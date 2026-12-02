// The coverage rule (A-006, D-182, R-055): the one module that decides which commits of a project's `main` the owner
// channel may publish (T-25 (1)); the owner channel reads it at each run, and `replay` reads it in R-134. A commit is
// covered by a `limen land` whose `landed` marker names where `main` was when it merged (rule (1)), by the trailer of
// the Limen command that made it when it changes nothing that command may not change (rule (2)), or, until R-065's
// `ticket commit`, by the temporary rule for ticket folders and the board (D-182 (1)); one that changes no path, by
// rule (1) alone. A commit that changes an owner file is covered by no rule here (R-135 adds the owner channel's own).
// Publication moves `main` by fast-forward alone, so it stops before the first commit no rule covers, which it names
// with its reason. The repository the rule reads holds both tips; it reads it through the caller's git, so the owner
// channel's own clone and environment serve it.
import type { Landed } from "../job/record.ts";
import { isOwnerPath } from "./owner-files.ts";

/** The trailer by which a Limen command covers its own commit: `Limen-Command: <command> <argument>` (D-182 (2)). */
const TRAILER_KEY = "Limen-Command";
/** The board, which `limen land` and `limen ticket done` regenerate in their closing commits. */
const BOARD = "spec/build.md";
/** A path inside a ticket folder, `spec/features/<lane>/[<month>/]FNNN-slug/…` (src/project/series.ts). */
const TICKET_FOLDER = /^spec\/features\/(?:planned|active|done|dropped)\/(?:\d{4}-\d{2}\/)?F\d+-[^/]+\/./;

/** Whether `path` is one a ticket's close changes: a file in a ticket folder, or the board. */
function isClosePath(path: string): boolean {
	return path === BOARD || TICKET_FOLDER.test(path);
}

/**
 * The commands that cover their own commits, each with the paths it may change (D-182 (2)): `limen land` and `limen
 * ticket done` close tickets, so their closing commits change ticket folders and the board alone. R-065, R-066, R-070,
 * R-134 and R-135 add their commands here.
 */
const COMMANDS = {
	land: isClosePath,
	"ticket done": isClosePath,
} as const satisfies Readonly<Record<string, (path: string) => boolean>>;

/** A command that covers its own commit by its trailer. */
export type CoveringCommand = keyof typeof COMMANDS;

/** The trailer that ends the message of a commit `command` makes for `argument`, such as `Limen-Command: land <id>`. */
export function commandTrailer(command: CoveringCommand, argument: string): string {
	return `${TRAILER_KEY}: ${command} ${argument}`;
}

/** Why a commit stops publication: no rule covers it, it changes an owner file, or the candidate left the tip. */
export const COVERAGE_REASONS = ["uncovered", "owner-files", "diverged"] as const;
export type CoverageReason = (typeof COVERAGE_REASONS)[number];
/**
 * The rule that covers a commit: `land`, rule (1); `command`, rule (2), its command's trailer; `ticket-folders`, the
 * temporary rule of D-182 (1), which R-065 removes.
 */
export type CoveringRule = "land" | "command" | "ticket-folders";
/** The first commit that publication stops before, and why. */
export type Blocked = { readonly sha: string; readonly reason: CoverageReason };
/**
 * The commit publication may move `main` to; when it stops short of the candidate, the commit that holds it; and the
 * rule of each commit the walk found covered, which the owner channel's output counts.
 */
export type Judgment = {
	readonly target: string;
	readonly blocked: Blocked | undefined;
	readonly covered: ReadonlyMap<string, CoveringRule>;
};
/** Git in the repository that holds both tips: its output for `args`, with `input` on its standard input; it throws. */
export type GitReader = (args: readonly string[], input?: string) => string;
/**
 * What the rule judges: `base`, the tip `main` is published at; `candidate`, the tip to publish; `markers`, the
 * `landed` markers of the project's job records, live and archived; and `git`, the repository that holds both tips.
 */
export type Tips = {
	readonly git: GitReader;
	readonly base: string;
	readonly candidate: string;
	readonly markers: readonly Landed[];
};

/**
 * The target of a publication from `base` towards `candidate` (R-055, Change 3). When `base` is no ancestor of
 * `candidate`, the target is `base` and the candidate is `diverged`. Otherwise each commit `F` of the candidate's
 * first-parent chain after `base`, oldest first, brings the commits reachable from it and from neither `base` nor the
 * `F` before it; the target is the newest `F` up to which every such commit is covered and that `base` is an ancestor
 * of, so the push is a fast-forward. The first commit no rule covers, oldest first in topological order, holds the
 * rest, with the reason `owner-files` when it changes an owner file, else `uncovered`.
 */
export function judgeTips(tips: Tips): Judgment {
	const { git, base, candidate } = tips;
	const covered = new Map<string, CoveringRule>();
	if (base === candidate) {
		return { target: base, blocked: undefined, covered };
	}
	if (lines(git(["rev-list", "--max-count=1", base, `^${candidate}`])).length > 0) {
		return { target: base, blocked: { sha: candidate, reason: "diverged" }, covered };
	}
	const descendants = new Set(lines(git(["rev-list", "--ancestry-path", candidate, `^${base}`])));
	const landed = landCovered(git, base, tips.markers);
	let target = base;
	let previous: string | undefined;
	for (const tip of lines(git(["rev-list", "--first-parent", "--reverse", candidate, `^${base}`]))) {
		const before = previous === undefined ? [] : [`^${previous}`];
		for (const commit of lines(git(["rev-list", "--topo-order", "--reverse", tip, `^${base}`, ...before]))) {
			const judged = ruleOf(git, commit, landed);
			if (judged === "owner-files" || judged === "uncovered") {
				return { target, blocked: { sha: commit, reason: judged }, covered };
			}
			covered.set(commit, judged);
		}
		target = descendants.has(tip) ? tip : target;
		previous = tip;
	}
	return { target, blocked: undefined, covered };
}

/**
 * The rule that covers `commit`, or why none does: an owner file first, which no rule of this module covers, then rule
 * (1) by `landed`, the commits the lands brought, then rule (2), then the temporary rule. A commit that changes no path
 * is covered by rule (1) alone: rule (2) and the temporary rule judge the paths a commit changes, so with none they
 * would publish an empty hand commit and its message unjudged (R-055, Decision 14, F2).
 */
function ruleOf(
	git: GitReader,
	commit: string,
	landed: ReadonlySet<string>,
): CoveringRule | Exclude<CoverageReason, "diverged"> {
	const paths = changedPaths(git, commit);
	if (paths.some(isOwnerPath)) {
		return "owner-files";
	}
	if (landed.has(commit)) {
		return "land";
	}
	if (paths.length === 0) {
		return "uncovered";
	}
	if (coveredByTrailer(git, commit, paths)) {
		return "command";
	}
	return coveredUntilTicketCommit(paths) ? "ticket-folders" : "uncovered";
}

/**
 * Rule (1): the commits a land brought, each reachable from a marker's `sha` and not from its `from`, where `main` was
 * when that land merged, so a commit `main` held before the merge never rides on it (R-055, Decision 1). A marker
 * without `from`, or whose commits the repository lacks, covers nothing. Only the commits not reachable from `base` are
 * read: a marker whose `sha` is published covers nothing that is not published already.
 */
function landCovered(git: GitReader, base: string, markers: readonly Landed[]): ReadonlySet<string> {
	const spans = markers.flatMap(({ sha, from }) => (from === undefined ? [] : [{ sha, from }]));
	if (spans.length === 0) {
		return new Set();
	}
	const present = commitsAmong(git, [...new Set(spans.flatMap(({ sha, from }) => [sha, from]))]);
	const known = spans.filter(({ sha, from }) => present.has(sha) && present.has(from));
	if (known.length === 0) {
		return new Set();
	}
	const tips = [...new Set(known.map(({ sha }) => sha))];
	const unpublished = new Set(lines(git(["rev-list", "--stdin", `^${base}`], `${tips.join("\n")}\n`)));
	const covered = new Set<string>();
	for (const { sha, from } of known.filter((span) => unpublished.has(span.sha))) {
		for (const commit of lines(git(["rev-list", sha, `^${from}`, `^${base}`]))) {
			covered.add(commit);
		}
	}
	return covered;
}

/** The commits among `ids` that the repository holds as commits; an id it lacks or of another object is left out. */
function commitsAmong(git: GitReader, ids: readonly string[]): ReadonlySet<string> {
	const answers = lines(git(["cat-file", "--batch-check=%(objectname) %(objecttype)"], `${ids.join("\n")}\n`));
	return new Set(answers.filter((line) => line.endsWith(" commit")).map((line) => line.slice(0, line.indexOf(" "))));
}

/**
 * Rule (2): a commit whose message holds exactly one `Limen-Command:` trailer that names a command of `COMMANDS` with
 * an argument is covered when every path it changes is one that command may change (D-182 (2)). Git reads the
 * trailers, so a line in the middle of the message is none.
 */
function coveredByTrailer(git: GitReader, commit: string, paths: readonly string[]): boolean {
	const format = `--format=%(trailers:key=${TRAILER_KEY},valueonly,separator=%x00)`;
	const values = git(["log", "-1", "--no-show-signature", "--no-notes", format, commit])
		.replace(/\n$/, "")
		.split("\0")
		.filter(Boolean);
	if (values.length !== 1) {
		return false;
	}
	const [value = ""] = values;
	const command = Object.entries(COMMANDS).find(
		([name]) => value.startsWith(`${name} `) && value.length > name.length + 1,
	);
	return command !== undefined && paths.every(command[1]);
}

/**
 * The temporary rule of D-182 (1), removed by R-065: until `limen ticket commit` commits a ticket, a commit that changes
 * only ticket folders and the board is covered, as the coordinator commits a ticket by hand.
 */
function coveredUntilTicketCommit(paths: readonly string[]): boolean {
	return paths.every(isClosePath);
}

/**
 * The paths `commit` changes against its first parent, or against the empty tree for a root commit, without renames, so
 * a rename counts at both its ends.
 */
function changedPaths(git: GitReader, commit: string): readonly string[] {
	const [, parent] = lines(git(["rev-list", "--parents", "--max-count=1", commit]))[0]?.split(" ") ?? [];
	const from = parent ?? git(["hash-object", "-t", "tree", "--stdin"], "").trim();
	return git(["diff-tree", "-r", "--no-renames", "--name-only", "-z", from, commit]).split("\0").filter(Boolean);
}

/** The non-empty lines of `text`. */
function lines(text: string): string[] {
	return text.split("\n").filter(Boolean);
}
