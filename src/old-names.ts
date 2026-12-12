// The table of old names (T-18): a command, an engine value, a flag or a role that a cut removed refuses with one line
// instead of reading as unknown, so a caller learns what replaced it. R-085 removes the table at the end of the rebuild.
// This module holds the table and its lines; the shared parser (src/parser.ts) reads the words that name a removed
// command or flag and builds the refusal from them (D-044), so this module imports nothing from it.
import { LimenError } from "./outcome.ts";
import { ticketNumbersIn } from "./spec/ticket-number.ts";

/**
 * A word of a removed command's old form: a positional, one word or, last, the text of the remaining words; a switch;
 * or a flag with a value.
 */
export type OldWord =
	| { readonly positional: string; readonly type: "word" | "text"; readonly optional?: true; readonly about: string }
	| { readonly flag: string; readonly value?: string; readonly repeatable?: true; readonly about: string };
/** The values the shared parser read from the old words, by the names the words declare. */
export type OldValues = {
	readonly get: (name: string) => string | undefined;
	readonly list: (name: string) => readonly string[];
	readonly has: (name: string) => boolean;
};
/** A Limen command by its name and its words, which the parser writes as a shell reads them back (D-045 (5.1)). */
export type NextCommand = {
	readonly name: string;
	readonly flags?: readonly string[];
	readonly positionals?: readonly string[];
};
/**
 * A `next` built from the words after a removed name, as the shared parser reads them by `words`; `removed` is the
 * value a removed flag took, which its words leave out, when it took one.
 */
export type NextOf = {
	readonly words: readonly OldWord[];
	readonly of: (values: OldValues | undefined, removed?: string) => NextCommand;
};

/**
 * A removed name: the name, the feature it was removed with, the ticket that removed it, what to use instead, and the
 * refusal's `next` (D-046 (1)). `next` is a Limen command only when the successor is a fixed command, or one built
 * from the words after the name (`NextOf`, given `undefined` when they do not parse); otherwise it is null, and the
 * refusal's line says `instead`.
 */
export type OldName = {
	readonly name: string;
	readonly feature: string;
	readonly ticket: string;
	readonly instead: string;
	/**
	 * What happened to a name that was renamed or split, not removed; its refusal line says this instead of "was
	 * removed with": `limen <name> <happened> (<ticket>)`.
	 */
	readonly happened?: string;
	readonly next: string | null | NextOf;
};
/**
 * Where a removed name came from: a caller gave it on the command line (a usage error, exit code 2), or Limen read it
 * from a job record that an older version wrote (a refusal, exit code 1).
 */
export type NameSource = "argument" | "record";
/** A removed value, an engine or a role: Limen reads no words after it, so its `next` is fixed. */
export type OldValue = OldName & { readonly next: string | null };

/** The switches of the old `jobs`, each of which asked for a list of jobs. */
const JOBS_FLAGS = ["running", "active", "all"] as const;

/** Every cut ticket that removes a command adds its entry here. */
export const OLD_NAMES: readonly OldName[] = [
	{
		name: "webhook",
		feature: "finish webhooks",
		ticket: "R-002",
		instead: "the coordinator gets a wake when a job ends",
		next: null,
	},
	{
		name: "linear",
		feature: "the Linear mirror",
		ticket: "R-003",
		instead: "spec/features/ is the only record of ticket state",
		next: null,
	},
	{
		name: "planning",
		feature: "private planning",
		ticket: "R-006",
		instead: "planning files are committed to Git",
		next: null,
	},
	{
		name: "highlight",
		feature: "the Herdr highlight",
		ticket: "R-006",
		instead: "Herdr shows Limen's tabs without a mark",
		next: null,
	},
	{
		name: "ticket-author",
		feature: "ticket authorship",
		ticket: "R-006",
		instead: "git log --diff-filter=A --follow -- <ticket path>",
		next: null,
	},
	{
		name: "wait",
		feature: "waiting on a job",
		ticket: "R-006",
		instead: "the coordinator gets a wake when a job ends",
		next: null,
	},
	// A subcommand: `main` refuses it before it looks for a registered one.
	{
		name: "ticket series",
		feature: "ticket series",
		ticket: "R-006",
		instead: "each project numbers its own tickets",
		next: null,
	},
	// Subcommands too, whatever words follow.
	{
		name: "picture tick",
		feature: "the map jobs",
		ticket: "R-007",
		instead: "no job refreshes the map; limen picture build checks it",
		next: "limen picture build",
	},
	{
		name: "picture watch",
		feature: "the map watch",
		ticket: "R-007",
		instead: "limen status names a leftover watch hook and limen migrate replaces it with the hook on main",
		next: "limen status",
	},
	// D-038: one job's record moved to `show`, and the list of every job to `status --all`. D-045 (2): a flag asks for
	// the list, so only the job word alone names `show`.
	{
		name: "jobs",
		feature: "the split of the job list into status --all and show",
		ticket: "R-014",
		instead: "limen status --all lists every job and limen show <job> shows one",
		happened: "was split into limen status --all, which lists every job, and limen show <job>, which shows one",
		next: {
			// The old words: `[--running|--active|--all|--label <prefix>|<job>]`.
			words: [
				{ positional: "job", type: "word", optional: true, about: "one job" },
				...JOBS_FLAGS.map((flag): OldWord => ({ flag, about: "a list of jobs" })),
				{ flag: "label", value: "prefix", about: "the jobs whose label starts with it" },
			],
			of: (values) => {
				const job = values?.get("job");
				const listed = [...JOBS_FLAGS, "label"].some((flag) => values?.has(flag));
				return job === undefined || listed
					? { name: "status", flags: ["--all"] }
					: { name: "show", positionals: [job] };
			},
		},
	},
	{
		name: "queue",
		feature: "the seat group",
		ticket: "R-014",
		instead: "limen seat queue",
		happened: "was renamed to limen seat queue",
		next: "limen seat queue",
	},
	{
		name: "sweep",
		feature: "the seat group",
		ticket: "R-032",
		instead: "limen seat sweep",
		happened: "was renamed to limen seat sweep",
		next: "limen seat sweep",
	},
	// D-097 (4) (b), (k), T-18: prune, retire and the close of leftover Herdr tabs are daily steps of the seat sweep, with
	// no command of their own, so any words after either name, `--retire` and `--dry-run` among them, name the sweep.
	{
		name: "prune",
		feature: "the seat sweep's daily steps",
		ticket: "R-101",
		instead: "limen seat sweep",
		happened: "became the daily prune and retire of limen seat sweep",
		next: "limen seat sweep",
	},
	{
		name: "close",
		feature: "the seat sweep's daily steps",
		ticket: "R-101",
		instead: "limen seat sweep",
		happened: "became the daily close of leftover Herdr tabs in limen seat sweep",
		next: "limen seat sweep",
	},
	// A-010, D-097 (6) (c): any process could set a text that every coordinator followed, or hold the start of other
	// jobs, so the rules go with every word after the name; the automatic resume after the subscription limit took over
	// their one use, and `limen decide` records a time-bound instruction from the owner's quoted words in one project
	// (T-42 (2), R-072). It needs those words, which no old rule holds, so no command line stands in `next` (D-046 (1)).
	{
		name: "rule",
		feature: "seat rules",
		ticket: "R-102",
		instead:
			"Limen itself resumes a job the subscription limit stopped, 5 minutes after the reset (limen seat sweep), and limen decide records a time-bound instruction in the owner's own words for one project",
		next: null,
	},
	// A-033: every job of a project wakes its registered coordinator, whichever session or shell spawned it, so no
	// session subscribes to a job or leaves one, and no command replaces these (D-046 (1)).
	{
		name: "watch",
		feature: "per-session wake subscriptions",
		ticket: "R-132",
		instead: "every job of the project wakes the project's registered coordinator",
		next: null,
	},
	{
		name: "unwatch",
		feature: "per-session wake subscriptions",
		ticket: "R-132",
		instead: "every job of the project wakes the project's registered coordinator",
		next: null,
	},
	// T-18, D-184 (3): "publish" names only the owner channel's publication of main, so a group's finding is shared. The
	// old words are those of `group share`, so they build the same call under the new name; with no finding they do not
	// parse, and `next` names the new command's help.
	{
		name: "group publish",
		feature: "one word for publication",
		ticket: "R-136",
		instead: "limen group share",
		happened: "was renamed to limen group share",
		next: {
			// The old words: `[GROUP-ID] [--team team-N] "finding"`.
			words: [
				{ positional: "group", type: "word", optional: true, about: "the group's id, which the coordinator gives" },
				{ flag: "team", value: "team", about: "the one team that gets it" },
				{ positional: "finding", type: "text", about: "the finding" },
			],
			of: (values) => {
				if (values === undefined) {
					return { name: "group share", flags: ["--help"] };
				}
				const [group, team] = [values.get("group"), values.get("team")];
				return {
					name: "group share",
					flags: team === undefined ? [] : ["--team", team],
					positionals: [...(group === undefined ? [] : [group]), ...values.list("finding")],
				};
			},
		},
	},
	// D-042, R-207: a team's job held its turn open with this wait while its workers ran; the group hook now holds its run
	// open at its end and gives it each batch as a message, so no command takes the wait's place (D-046 (1)), whatever
	// words a member's older prompt gives.
	{
		name: "group wait",
		feature: "Limen's delivery of workers' ends",
		ticket: "R-207",
		instead: "a member's turn stays open while its workers run, and their ends reach it as messages",
		next: null,
	},
	// R-165, A-045, T-18: a model job fixed the ticket, board and map links after the work; the board is generated, and
	// `limen spec fix` commits it, so any words after the name name that one command.
	{
		name: "keeper",
		feature: "the spec keeper",
		ticket: "R-165",
		instead: "limen spec fix commits spec/build.md generated from the ticket folders",
		next: "limen spec fix",
	},
];

/**
 * Every cut ticket that removes an engine adds its entry here: a job record or an older group run's team route may
 * still name it. Pi is the one engine, and no flag names one since R-152, nor group start's `--team` since R-208.
 */
export const OLD_ENGINES: readonly OldValue[] = [
	{ name: "devin", feature: "Devin cloud jobs", ticket: "R-003", instead: "Pi is the only engine", next: null },
	{ name: "omp", feature: "the OMP engine", ticket: "R-004", instead: "Pi is the only engine", next: null },
];

/**
 * A removed flag: the command that took it, the flag with its dashes, and the fields of `OldName`; `value` marks one
 * that took a value, which the words its `next` is built from leave out with it, when it stood apart from the flag.
 */
export type OldFlag = OldName & { readonly command: string; readonly value?: true };

/** The one removal of `--tab`, on each command that took it. */
const TAB = {
	name: "--tab",
	feature: "hosted jobs",
	ticket: "R-005",
	instead: "jobs run detached with a Herdr log tab; correct one with limen steer",
	next: null,
} as const;

/**
 * The removal of the route flags and the time limit flag (A-030, A-059, Decision 4): a job's route changes only by a
 * change of the owner's routes file, so no flag sets one, and no fixed command replaces the call (D-046 (1)).
 */
const ROUTE_FLAG = {
	feature: "routes from the owner's routes file",
	ticket: "R-152",
	instead:
		"a job takes its role's provider, model, reasoning level and time limit from .agents/limen/routes.json of the published copy, a continuation its parent's and a group's job its team's; Pi is the only engine, and the owner changes the file through the owner channel's land-owner",
	next: null,
} as const;
/**
 * The one removal of `--label` (T-24, R-067): Limen builds a job's label from its record, so no flag names one and no
 * fixed command replaces the call; the same command without the flag runs.
 */
const LABEL = {
	name: "--label",
	value: true,
	feature: "labels built from the record",
	ticket: "R-067",
	instead:
		"Limen builds a job's label from its record, <title> · <role> r<round> · FNNN; run the command again without --label",
	next: null,
} as const;
/**
 * The words of `limen spawn` before R-181 beside a removed role flag: its task and the flags it took, the other role
 * flag among them, so the refusal of either builds its `next` from them (`spawnNext`).
 */
const OLD_SPAWN_WORDS: readonly OldWord[] = [
	{ positional: "task", type: "text", optional: true, about: "the task" },
	{ flag: "role", value: "role", about: "the job's role" },
	{ flag: "review", about: "a reviewer" },
	{ flag: "branch", value: "branch", about: "the branch the job works on" },
	{ flag: "repo", value: "repo", about: "the child repository of a workspace" },
	{ flag: "base", value: "commit", about: "where a review's range starts" },
	{ flag: "head", value: "commit", about: "where a review's range ends" },
	{ flag: "task-file", value: "file", about: "the task's file" },
	{ flag: "prepare", value: "command", about: "the command before the engine starts" },
	{ flag: "priority", value: "1|2|3", about: "the place in the start queue" },
	{ flag: "extension", value: "path", about: "a Pi extension" },
	{ flag: "detached", about: "detached" },
];
/**
 * The words of `limen group start` beside `--team` before R-208: its folder and its flags, another `--team` among them,
 * so its refusal builds the same start without `--team` from them (`groupStartNext`).
 */
const OLD_GROUP_START_WORDS: readonly OldWord[] = [
	{ positional: "folder", type: "word", about: "the ticket's folder" },
	{ flag: "team", value: "route", repeatable: true, about: "another team's route" },
	{ flag: "rounds", value: "rounds", about: "the rounds in order" },
	{ flag: "workers", value: "n", about: "the workers each team may start" },
	{ flag: "timeout", value: "duration", about: "the group's time limit" },
	{ flag: "extension", value: "path", repeatable: true, about: "a Pi extension every team loads" },
	{ flag: "team-extension", value: "team-N=path", repeatable: true, about: "a Pi extension one team loads" },
	{ flag: "detached", about: "detached" },
];
/** The flags of the old group start that the new one keeps as they were given, in the order the start names them. */
const KEPT_GROUP_START_FLAGS = ["rounds", "workers", "timeout", "extension", "team-extension"] as const;
/**
 * The group start that replaces an old one read as `values` (R-208 Decision 5): the same folder and every flag but
 * `--team`, as the removals of `land --yes` and `ticket new --lane` keep theirs; the help when the words do not parse.
 */
function groupStartNext(values: OldValues | undefined): NextCommand {
	if (values === undefined) {
		return { name: "group start", flags: ["--help"] };
	}
	const flags = KEPT_GROUP_START_FLAGS.flatMap((name) => values.list(name).flatMap((value) => [`--${name}`, value]));
	return {
		name: "group start",
		positionals: values.list("folder"),
		flags: [...flags, ...(values.has("detached") ? ["--detached"] : [])],
	};
}
/** The flags of the old spawn that a module role's spawn keeps as they were given. */
const KEPT_SPAWN_FLAGS = ["branch", "repo", "task-file", "prepare", "priority", "extension"] as const;
/**
 * The roles of a research question's runs, which the research runner alone starts (D-251 (13), R-215), so no spawn
 * stands for an old spawn of either; the role table marks them (`startedBy`, src/runtime/roles.ts), which imports this
 * module.
 */
const RESEARCH_ROLES: readonly string[] = ["researcher", "judge"];
/**
 * The spawn that replaces an old spawn of `role` read as `values` (R-181, T-18): a worker or a reviewer by the one
 * ticket number its task named, a reviewer with its `--base` and `--head`; a quality pass with its flags but no task,
 * which Limen writes (R-079 Decision 8), so the new form is no usage error; a researcher's or a judge's submit
 * (`researchNext`); another module role with its task and its flags; the help when the words do not parse or name no
 * one ticket.
 */
function spawnNext(role: string | undefined, values: OldValues | undefined): NextCommand {
	const help = { name: "spawn", flags: ["--help"] };
	if (values === undefined || role === undefined || role === "") {
		return help;
	}
	if (RESEARCH_ROLES.includes(role)) {
		return researchNext(role, values);
	}
	const flagWords = (names: readonly string[]) =>
		names.flatMap((name) => values.list(name).flatMap((value) => [`--${name}`, value]));
	if (role === "quality") {
		return {
			name: "spawn",
			positionals: [role],
			flags: flagWords(KEPT_SPAWN_FLAGS.filter((name) => name !== "task-file")),
		};
	}
	if (role !== "worker" && role !== "reviewer") {
		return { name: "spawn", positionals: [role, ...values.list("task")], flags: flagWords(KEPT_SPAWN_FLAGS) };
	}
	const numbers = [...new Set(ticketNumbersIn(values.list("task").join(" ")))];
	const [number] = numbers;
	if (numbers.length !== 1 || number === undefined) {
		return help;
	}
	return { name: "spawn", positionals: [role, number], flags: role === "reviewer" ? flagWords(["base", "head"]) : [] };
}
/**
 * The submit that stands for an old spawn of `role`, a researcher or a judge, read as `values` (D-251 (6), R-215): a
 * researcher's task words as the question, as spawn's own refusal of the role builds it, so the new form is no usage
 * error (T-37); the submit's help with no task words, with stdin's `-` or a task file, whose words the refusal does not
 * read, as spawn's refusal takes them (`runnerSpawn`, src/job/spawning.ts), and for a judge, which Limen starts once
 * both reports are in.
 */
function researchNext(role: string, values: OldValues): NextCommand {
	const question = values.list("task").join(" ");
	if (role !== "researcher" || question.trim() === "" || question === "-" || values.has("task-file")) {
		return { name: "research submit", flags: ["--help"] };
	}
	return { name: "research submit", positionals: [question] };
}
/** The removal of spawn's role flags (R-181): the role is spawn's first word, and a ticket's job takes its number. */
const ROLE_FLAG = { feature: "jobs spawned by their ticket's number", ticket: "R-181" } as const;
/** The route flags of a job: every command that took them took these four. */
const ROUTE_FLAGS = ["--engine", "--provider", "--model", "--thinking"] as const;
/** Each command that took the route flags, with `--timeout` where it took that too. */
const ROUTE_COMMANDS: ReadonlyArray<readonly [string, readonly string[]]> = [
	["spawn", [...ROUTE_FLAGS, "--timeout"]],
	["continue", [...ROUTE_FLAGS, "--timeout"]],
	["github review", ROUTE_FLAGS],
	["github work", ROUTE_FLAGS],
];
/**
 * Every cut ticket that removes a flag adds its entry here, and the command's registry entry keeps the flag as a
 * removed part of its schema (`src/parser.ts`), so a flag value that looks like it, as in `--task-file --tab`, still
 * reads as a value.
 */
export const OLD_FLAGS: readonly OldFlag[] = [
	{ ...TAB, command: "spawn" },
	{ ...TAB, command: "continue" },
	{ ...TAB, command: "group start" },
	{ ...LABEL, command: "spawn" },
	{ ...LABEL, command: "continue" },
	{
		...ROLE_FLAG,
		command: "spawn",
		name: "--role",
		value: true,
		// D-251 (6), R-215: the research runner alone starts a researcher and a judge, so the line names the submit.
		instead:
			"the role is spawn's first word: limen spawn worker F012 or limen spawn reviewer F012 by the ticket's number, and limen spawn quality for a quality pass; a research question is limen research submit \"question\", whose researchers and judge Limen starts",
		next: {
			words: OLD_SPAWN_WORDS,
			of: (values, role) => spawnNext(values?.has("review") ? "reviewer" : role?.trim(), values),
		},
	},
	{
		...ROLE_FLAG,
		command: "spawn",
		name: "--review",
		instead:
			"a reviewer is spawn's first word with its ticket's number, limen spawn reviewer F012, which reviews the branch of the ticket's newest finished worker with unlanded work",
		next: { words: OLD_SPAWN_WORDS, of: (values) => spawnNext("reviewer", values) },
	},
	{
		command: "continue",
		name: "--review",
		feature: "reviews in a continued session",
		ticket: "R-006",
		instead: "a re-review is a new review job: limen spawn reviewer FNNN",
		next: null,
	},
	{
		command: "group status",
		name: "--json",
		feature: "the JSON group status",
		ticket: "R-006",
		instead: "limen group status shows the run",
		next: {
			// The words of `group status` without the removed flag: at most the group id, which the coordinator gives.
			words: [{ positional: "group", type: "word", optional: true, about: "the group's id" }],
			of: (values) => ({ name: "group status", positionals: values?.list("group") ?? [] }),
		},
	},
	{
		command: "picture build",
		name: "--out",
		feature: "the Picture viewer",
		ticket: "R-007",
		instead: "picture build writes no page; --json F writes the model",
		next: null,
	},
	// A-033: `--running` steered every running job whose wake the caller's session subscribed to; the jobs are the
	// project's coordinator's, so each is steered by its id, which no fixed command gives (D-046 (1)).
	{
		command: "steer",
		name: "--running",
		feature: "per-session wake subscriptions",
		ticket: "R-132",
		instead: 'steer each job by its id: limen steer <job> "text"',
		next: null,
	},
	// R-065 Change 9: a ticket starts in planned/, and `limen ticket start` moves it to active/ in a commit with its date
	// and the board, so the lane flag goes; the old words without it build the same `ticket new`.
	{
		command: "ticket new",
		name: "--lane",
		value: true,
		feature: "tickets written straight into active/",
		ticket: "R-065",
		instead:
			"limen ticket new writes a ticket in planned/, and limen ticket start with its number moves it to active/ in one commit",
		next: {
			// The old words without the lane: `"title" [--touches ids]`.
			words: [
				{ positional: "title", type: "text", about: "what becomes true" },
				{ flag: "touches", value: "ids", about: "the map places it changes" },
			],
			of: (values) => {
				if (values === undefined) {
					return { name: "ticket new", flags: ["--help"] };
				}
				const touches = values.get("touches");
				return {
					name: "ticket new",
					flags: touches === undefined ? [] : ["--touches", touches],
					positionals: [values.get("title") ?? ""],
				};
			},
		},
	},
	// R-185, A-012: land asks nothing, in a terminal or out of it, so the flag that skipped its question goes; the old
	// words without it build the same land, and with no job the land's help.
	{
		command: "land",
		name: "--yes",
		feature: "a land that asks nothing",
		ticket: "R-185",
		instead: "land asks no question and refuses until its conditions hold; run the same land without --yes",
		next: {
			words: [
				{ positional: "job", type: "word", about: "the job" },
				{ flag: "onto", value: "branch", about: "the checked-out branch" },
				{ flag: "keep-open", about: "keep the ticket active" },
				{ flag: "note", value: "text", about: "the outcome's note" },
			],
			of: (values) => {
				if (values === undefined) {
					return { name: "land", flags: ["--help"] };
				}
				const [onto, note] = [values.get("onto"), values.get("note")];
				const flags = [
					...(onto === undefined ? [] : ["--onto", onto]),
					...(values.has("keep-open") ? ["--keep-open"] : []),
					...(note === undefined ? [] : ["--note", note]),
				];
				return { name: "land", positionals: values.list("job"), flags };
			},
		},
	},
	// R-066 Change 6, A-045: the board is generated whole, and `limen spec fix` commits it; `limen board` stays a read.
	{
		command: "board",
		name: "--write",
		feature: "the generated board",
		ticket: "R-066",
		instead: "limen spec fix commits spec/build.md generated from the ticket folders",
		next: "limen spec fix",
	},
	// R-208, A-030, D-254 (2): a group's teams are the entries of the team list of the published routes file, an owner
	// file, so the flag that gave each team's route goes; the old words build the same start without it (Decision 5).
	{
		command: "group start",
		name: "--team",
		value: true,
		feature: "teams' routes from the owner's routes file",
		ticket: "R-208",
		instead:
			"a group's teams are the entries of the team list of .agents/limen/routes.json in the published copy, team-1 first, each a provider, model and reasoning level; the owner changes the file through the owner channel's land-owner",
		next: { words: OLD_GROUP_START_WORDS, of: (values) => groupStartNext(values) },
	},
	{
		command: "picture serve",
		name: "--dir",
		feature: "the Picture viewer",
		ticket: "R-007",
		instead: "picture serve serves the jobs of the project it runs in, at /activity.json and /events",
		next: null,
	},
	...ROUTE_COMMANDS.flatMap(([command, flags]) => flags.map((name): OldFlag => ({ ...ROUTE_FLAG, command, name }))),
];

/**
 * Every cut ticket that removes a role adds its entry here. A role exists only as a package template (A-042), so the
 * table is read only when the package holds no preamble for the role.
 */
export const OLD_ROLES: readonly OldValue[] = [
	{ name: "picture", feature: "the map jobs", ticket: "R-007", instead: "no role maintains the map", next: null },
	{
		name: "scout",
		feature: "the scout role",
		ticket: "R-009",
		instead:
			"the coordinator answers a short question itself; a long one is a survey ticket, whose deliverable is a notes file",
		next: null,
	},
	// R-165: the keeper's records stay history, which `limen stats` reads as any role's; a spawn or a continuation of
	// the role refuses.
	{
		name: "keeper",
		feature: "the spec keeper",
		ticket: "R-165",
		instead: "limen spec fix commits spec/build.md generated from the ticket folders",
		next: "limen spec fix",
	},
];

/** The typed refusal of a removed name with its line, by where the name came from (T-02, T-18). */
export function removedRefusal(message: string, next: string | null, source: NameSource): LimenError {
	return new LimenError({ class: source === "argument" ? "usage" : "refused", code: "REMOVED", message, next });
}

/**
 * The table holds removed commands (`OLD_NAMES`), removed engine values (`OLD_ENGINES`), removed flags
 * (`OLD_FLAGS`) and removed roles (`OLD_ROLES`). This is the line of a removed command, or `undefined` for a name
 * `OLD_NAMES` does not hold; a subcommand is named with its command, as `ticket series`. The wake hook shows it for
 * a removed `/limen` word.
 */
export function removedCommand(name: string): string | undefined {
	const old = OLD_NAMES.find((entry) => entry.name === name);
	if (!old) {
		return undefined;
	}
	return old.happened
		? `limen ${old.name} ${old.happened} (${old.ticket})`
		: `limen ${old.name} was removed with ${old.feature} (${old.ticket}); ${old.instead}`;
}

/**
 * The line of a removed engine value, or `undefined` for a value `OLD_ENGINES` does not hold. The reader of a recorded
 * engine, a job record's or a group run's team route's, refuses with it before its own error (`engineProfile`,
 * src/runtime/engine.ts), so such a record gets this line.
 */
export function removedEngine(name: string): string | undefined {
	const old = OLD_ENGINES.find((entry) => entry.name === name);
	return old && `engine ${old.name} was removed with ${old.feature} (${old.ticket}); ${old.instead}`;
}

/**
 * Throws the refusal of a removed engine value that a job record or a group run's team route names (exit code 1); a
 * value `OLD_ENGINES` does not hold passes. No command line names an engine since group start's `--team` went (R-208),
 * so recorded data is its one source.
 */
export function refuseRemovedEngine(name: string): void {
	const old = OLD_ENGINES.find((entry) => entry.name === name);
	if (old) {
		throw removedRefusal(removedEngine(name) ?? name, old.next, "record");
	}
}

/**
 * The line of a removed role, or `undefined` for a role `OLD_ROLES` does not hold. Spawn and continue resolve the
 * role's preamble before the job id and the job folder, so a refused role writes nothing.
 */
export function removedRole(name: string): string | undefined {
	const old = OLD_ROLES.find((entry) => entry.name === name);
	return old && `role ${old.name} was removed with ${old.feature} (${old.ticket}); ${old.instead}`;
}

/** Throws the refusal of a removed role; a role `OLD_ROLES` does not hold passes. */
export function refuseRemovedRole(name: string, source: NameSource): void {
	const old = OLD_ROLES.find((entry) => entry.name === name);
	if (old) {
		throw removedRefusal(removedRole(name) ?? name, old.next, source);
	}
}

/** The line of a removed flag of a command, or `undefined` for a flag `OLD_FLAGS` does not hold for that command. */
export function removedFlag(command: string, flag: string): string | undefined {
	const old = OLD_FLAGS.find((entry) => entry.command === command && entry.name === flag);
	return old && `limen ${old.command} ${old.name} was removed with ${old.feature} (${old.ticket}); ${old.instead}`;
}
