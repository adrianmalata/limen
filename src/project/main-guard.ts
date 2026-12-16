// The hook on `main` (T-22 (3), T-34 (4), D-215 (3), D-224, R-156): a git `reference-transaction` hook that refuses a
// process of a Limen session, the coordinator or one of its jobs (`LIMEN_SESSION`), each move of `main` that no Limen
// command makes (`LIMEN_MAIN_BY`, src/config.ts), and each move of `main` back but the seat sweep's hold step; a
// person's shell, which carries no marker, commits as before (D-224 (1)). It is a mistake guard, not a boundary (A-029,
// z. 14): a session can unset the one variable or set the other, and the owner channel's coverage rule
// (src/project/coverage-rule.ts) holds whatever the hook lets through. The hook is a POSIX shell file built from this
// module's constants and from src/project/owner-files.ts, so it starts no Node and its refusal names an owner file as
// `isOwnerPath` does. `limen init` and `limen migrate` install it where git reads it, refusing a hook that is not
// Limen's and replacing the map watch's (R-007); `limen status` names a guard that is missing, out of date or not
// Limen's.
import { lstatSync, readFileSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { dirname, isAbsolute, relative, sep } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import type { MainMover } from "../config.ts";
import { MAIN_REF } from "../git-names.ts";
import { type Refusal, refused } from "../outcome.ts";
import { gitCommonDir, gitHookPath, repoRoot } from "./git.ts";
import { ANY_DEPTH, OWNER_FOLDERS, ROOT_FILES } from "./owner-files.ts";

/** The hook git runs in each state of every ref transaction, the one that can cancel it (githooks(5)). */
const HOOK = "reference-transaction";
/** The line after the shebang by which Limen knows the guard as its own file. */
export const GUARD_MARKER = "# limen main guard";
/** The start of the line by which the map watch (R-007) marked its hook, a file of Limen's that the guard replaces. */
const WATCH_MARKER = "# limen picture watch ";
/** The one command whose move of `main` may go back: the seat sweep's hold step (T-22 (1), R-134 Decision 1). */
const BACKWARD: MainMover = "hold";
/** The words that end each refusal of the hook: git cancels only the ref's move, before it is made. */
const KEPT = "; your files and the index are kept";
/** The refusal of a move of `main` that no Limen command makes, around the session's kind. */
const NO_COMMAND = ["refused: main moves only through a Limen command, and this ", " session ran none"] as const;
/** Why such a move would hold `main` back: no rule of the owner channel covers it (A-006, D-182). */
const NO_COVER = ", so the owner channel would never publish it";
/** The refusal of a move of `main` that is not forward, around the 12 first characters of the commit it takes off. */
const NOT_FORWARD = [
	"refused: this would take ",
	" off main, which moves only forward outside the seat sweep's hold step",
] as const;
/** The step of a refused change of owner files: the owner's land-owner of one commit alone (D-182 (3), R-135). */
const OWNER_STEP = "commit the owner files alone on a branch limen/owner/<name> from main, for the owner's land-owner";
/** The step of any other refused change: a ticket, so that a job makes the change and a land brings it (T-22 (3)). */
const TICKET_STEP = 'limen ticket new "<what becomes true>"';
/** The step of a refused deletion of `main`: the summary of the project, which shows where it stands. */
const DELETION_STEP = "limen status";
/** What the owner does with a hook of the project's own where git reads the guard, before the command runs again. */
export const FOREIGN_STEP = "chain or move your own reference-transaction hook, then run";

/** `text` as one single-quoted word of the shell, which reads every character of it as it is. */
function quoted(text: string): string {
	return `'${text.replaceAll("'", `'\\''`)}'`;
}

/**
 * The shell `case` patterns of an owner file, in the three shapes `isOwnerPath` reads (src/project/owner-files.ts): a
 * name that is an owner file at any depth; an owner folder or a root owner file, or a folder on the way to one, as the
 * whole path; and a path inside an owner folder.
 */
function ownerPatterns(): string {
	const owned = [...OWNER_FOLDERS, ...ROOT_FILES];
	const onTheWay = owned.flatMap((path) => path.split("/").map((_, at, parts) => parts.slice(0, at + 1).join("/")));
	return [
		...[...ANY_DEPTH].flatMap((name) => [quoted(name), `*/${quoted(name)}`]),
		...[...new Set(onTheWay)].map(quoted),
		...OWNER_FOLDERS.map((folder) => `${quoted(`${folder}/`)}*`),
	].join(" | ");
}

/**
 * The shell function that prints the ticket `FNNN` when every path of its argument, one a line, lies in a folder of
 * that one ticket in `planned/` or `active/`, `spec/features/<lane>/FNNN-slug/…` (src/spec/ticket-number.ts), as
 * `limen ticket commit FNNN` commits them; nothing otherwise.
 */
const TICKET_OF = [
	"ticket_of() {",
	"\tcode=",
	"\twhile IFS= read -r path; do",
	"\t\tcase $path in spec/features/planned/*/?* | spec/features/active/*/?*) ;; *) return 0 ;; esac",
	`\t\trest=\${path#spec/features/*/}`,
	`\t\tfolder=\${rest%%/*}`,
	`\t\tthis=\${folder%%-*}`,
	`\t\tdigits=\${this#F}`,
	'\t\tcase $folder in "$this"-?*) ;; *) return 0 ;; esac',
	"\t\tcase $this in F*) ;; *) return 0 ;; esac",
	"\t\tcase $digits in '' | *[!0-9]*) return 0 ;; esac",
	`\t\t[ "\${#digits}" -ge 3 ] || return 0`,
	'\t\t[ -z "$code" ] || [ "$code" = "$this" ] || return 0',
	"\t\tcode=$this",
	"\tdone <<EOF",
	"$1",
	"EOF",
	"\tprintf '%s' \"$code\"",
	"}",
];

/**
 * The shell function that prints the job id `<id>` when its argument is a merge whose second parent is the tip of a
 * branch `limen/<id>`, a job's branch merged by hand, which `limen land <id>` lands; nothing otherwise.
 */
const JOB_OF = [
	"job_of() {",
	'\tsecond=$(git rev-parse --verify --quiet "$1^2") || return 0',
	"\trefs=$(git for-each-ref --points-at=\"$second\" --format='%(refname)' refs/heads/limen)",
	"\twhile IFS= read -r name; do",
	`\t\tid=\${name#refs/heads/limen/}`,
	"\t\tcase $id in '' | */*) continue ;; esac",
	"\t\tprintf '%s' \"$id\"",
	"\t\treturn 0",
	"\tdone <<EOF",
	"$refs",
	"EOF",
	"}",
];

/**
 * The shell function that prints the step that takes a refused move of `main`, from its first argument to its second,
 * to `main` (T-02, z. 12), by the first case that holds: every path it changes in a folder of one ticket, a merge of a
 * job's branch, an owner file among its paths, a deletion of `main`, else a new ticket. A move from no commit changes
 * its paths against the empty tree.
 */
function nextOf(): readonly string[] {
	return [
		"owner_in() {",
		"\twhile IFS= read -r path; do",
		`\t\tcase $path in ${ownerPatterns()}) return 0 ;; esac`,
		"\tdone <<EOF",
		"$1",
		"EOF",
		"\treturn 1",
		"}",
		"next_of() {",
		`\tif zero "$2"; then printf '%s' ${quoted(DELETION_STEP)}; return 0; fi`,
		"\tfrom=$1",
		'\tzero "$from" && from=$(git hash-object -t tree /dev/null)',
		'\tpaths=$(git -c core.quotePath=false diff-tree -r --no-renames --name-only "$from" "$2")',
		'\tcode=$(ticket_of "$paths")',
		'\tif [ -n "$code" ]; then printf \'limen ticket commit %s\' "$code"; return 0; fi',
		'\tjob=$(job_of "$2")',
		'\tif [ -n "$job" ]; then printf \'limen land %s\' "$job"; return 0; fi',
		`\tif owner_in "$paths"; then printf '%s' ${quoted(OWNER_STEP)}; return 0; fi`,
		`\tprintf '%s' ${quoted(TICKET_STEP)}`,
		"}",
	];
}

/**
 * The text of the hook on `main`: the shebang, the marker, the comment that it is a mistake guard, then its body. It
 * reads its standard input to the end on every path, so git never writes to a closed pipe; it acts only in the state
 * `prepared`, the one in which its exit 1 cancels the transaction, and only in a process of a session. It judges only
 * the lines of `refs/heads/main`: git gives that line to every move of `main` through `HEAD` too (a commit, an amend, a
 * reset, a merge; test/project/main-guard.test.ts), so a line of `HEAD` alone writes a `HEAD` and moves no `main`. Such
 * a line comes from another worktree's `HEAD`, which `git worktree add --detach` writes from the process in the main
 * checkout, where `HEAD` names `main`, and from a `HEAD` detached in the main checkout (A-101, R-170). Of each line
 * that moves `refs/heads/main` from one object to another (a symbolic ref's `ref:` values are no move of `main`, and an
 * old value git gives as the zero id is the ref's value before the transaction), it refuses one that no Limen command
 * makes, and one that is not forward but the hold step's; its two lines on stderr are what it refused and the step
 * that takes the change to `main`.
 */
export function mainGuardText(): string {
	return `${[
		"#!/bin/sh",
		GUARD_MARKER,
		"# A mistake guard, not a boundary: it refuses a move of main that a process of a Limen session (LIMEN_SESSION)",
		"# makes outside a Limen command (LIMEN_MAIN_BY), and a move of main back but the seat sweep's hold step; a person's",
		"# shell passes. The owner channel's coverage rule holds whatever it lets through. limen init and limen migrate",
		"# write this file, and replace it when its text differs from theirs.",
		`# It judges only the lines of ${MAIN_REF}: git gives one to every move of main through HEAD, so a line`,
		"# of HEAD alone moves no main; it writes another worktree's HEAD (git worktree add --detach) or a detached HEAD.",
		"input=$(cat)",
		'[ "$1" = prepared ] || exit 0',
		'[ -n "$LIMEN_SESSION" ] || exit 0',
		"say() { printf '%s\\n' \"$1\" >&2; }",
		"zero() { case $1 in *[!0]*) return 1 ;; esac; }",
		...TICKET_OF,
		...JOB_OF,
		...nextOf(),
		"while read -r old new ref; do",
		// A line of HEAD is skipped, as a move of main has its own line of refs/heads/main: from the hook, `git
		// symbolic-ref HEAD` reads the HEAD of the process's checkout, not the HEAD the line writes (A-101).
		`\t[ "$ref" = ${MAIN_REF} ] || continue`,
		"\tcase $old$new in '' | *[!0-9a-f]*) continue ;; esac",
		// Git gives the zero id as the old value of an update whose caller named none (githooks(5)), as `git update-ref -d`
		// does, so the ref's value before the transaction stands in for it; a ref that does not exist yet keeps it.
		'\tif zero "$old"; then',
		'\t\tnow=$(git rev-parse --verify --quiet "$ref")',
		'\t\t[ -z "$now" ] || old=$now',
		"\tfi",
		'\t[ "$old" != "$new" ] || continue',
		"\tback=",
		'\tif zero "$new"; then',
		"\t\tback=yes",
		'\telif ! zero "$old" && ! git merge-base --is-ancestor "$old" "$new" 2>/dev/null; then',
		"\t\tback=yes",
		"\tfi",
		`\tif [ -n "$LIMEN_MAIN_BY" ] && { [ -z "$back" ] || [ "$LIMEN_MAIN_BY" = ${BACKWARD} ]; }; then`,
		"\t\tcontinue",
		"\tfi",
		'\tif [ -n "$back" ]; then',
		`\t\tsay ${quoted(NOT_FORWARD[0])}"$(printf '%.12s' "$old")"${quoted(`${NOT_FORWARD[1]}${KEPT}`)}`,
		"\telse",
		`\t\tsay ${quoted(NO_COMMAND[0])}"$LIMEN_SESSION"${quoted(`${NO_COMMAND[1]}${NO_COVER}${KEPT}`)}`,
		"\tfi",
		'\tsay "next: $(next_of "$old" "$new")"',
		"\texit 1",
		"done <<EOF",
		"$input",
		"EOF",
		"exit 0",
	].join("\n")}\n`;
}

/**
 * What a repository holds where git reads the hook on `main`: `installed`, this release's text; `missing`, no file;
 * `stale`, a file of Limen's with another text, an older guard or the map watch's hook; `foreign`, any other file, or
 * a hooks folder inside the working tree, where a write would change the project's tree.
 */
export type MainGuardState = "installed" | "missing" | "stale" | "foreign";

/** The guard's place in a repository: its state, the absolute path git reads, and for `foreign` what is there. */
export type MainGuard = {
	readonly state: MainGuardState;
	readonly path: string;
	/** `hook`: another hook, or no regular file, at the path; `tree`: the hooks folder lies in the working tree. */
	readonly foreign?: "hook" | "tree";
};

/** Whether `path` is the folder `folder` or lies below it. */
function within(folder: string, path: string): boolean {
	const rest = relative(folder, path);
	return rest === "" || !(rest === ".." || rest.startsWith(`..${sep}`) || isAbsolute(rest));
}

/** Whether the text `text` of a hook file is Limen's: the guard's marker after the shebang, or the map watch's mark. */
function limensHook(text: string): boolean {
	const lines = text.split("\n");
	return lines[1] === GUARD_MARKER || lines.some((line) => line.startsWith(WATCH_MARKER));
}

/**
 * The guard's place in the Git repository at `repository`, its root: the path `git rev-parse --git-path
 * hooks/reference-transaction` names, so `core.hooksPath` counts, and every job worktree reads the same file; and what
 * is there. It only reads.
 */
export function mainGuardState(repository: string): MainGuard {
	const path = gitHookPath(repository, HOOK);
	const folder = dirname(path);
	const common = gitCommonDir(repository);
	if (within(repoRoot(repository), folder) && !(common !== undefined && within(common, folder))) {
		return { state: "foreign", path, foreign: "tree" };
	}
	const info = lstatSync(path, { throwIfNoEntry: false });
	if (info === undefined) {
		return { state: "missing", path };
	}
	if (!info.isFile()) {
		return { state: "foreign", path, foreign: "hook" };
	}
	const text = readFileSync(path, "utf8");
	if (text === mainGuardText()) {
		return { state: "installed", path };
	}
	return limensHook(text) ? { state: "stale", path } : { state: "foreign", path, foreign: "hook" };
}

/**
 * The refusal of the install at a `foreign` place (T-38, z. 29), with `again`, the command that installs it, as its
 * next: MAIN_HOOK_FOREIGN names the hook git reads there, which stays; MAIN_HOOK_IN_TREE names the hooks folder inside
 * the working tree, where a written hook would change the project's tree.
 */
export function guardRefusal(guard: MainGuard, again: string): Refusal {
	if (guard.foreign === "tree") {
		return refused(
			"MAIN_HOOK_IN_TREE",
			`the hooks folder ${dirname(guard.path)}, which core.hooksPath names, lies inside the working tree, so writing the hook on main there would change the project's tree; nothing was written; ${FOREIGN_STEP} ${again}`,
			again,
		);
	}
	return refused(
		"MAIN_HOOK_FOREIGN",
		`${guard.path} is a reference-transaction hook that is not Limen's, so the hook on main cannot go there; it stays as it is, and nothing was written; ${FOREIGN_STEP} ${again}`,
		again,
	);
}

/**
 * Writes the hook on `main` where `guard`, read by `mainGuardState`, says git reads it, when it is missing or stale,
 * with mode 0755 and atomically, the folder made when git made none; the place is read again first, so a foreign file
 * that came since is refused as at first, with `again` as the next (MAIN_HOOK_FOREIGN, MAIN_HOOK_IN_TREE). It returns
 * the place as it found it.
 */
export async function installMainGuard(repository: string, again: string): Promise<MainGuard> {
	const guard = mainGuardState(repository);
	if (guard.state === "foreign") {
		throw guardRefusal(guard, again);
	}
	if (guard.state !== "installed") {
		await mkdir(dirname(guard.path), { recursive: true });
		await atomicWrite(guard.path, mainGuardText(), { mode: 0o755 });
	}
	return guard;
}
