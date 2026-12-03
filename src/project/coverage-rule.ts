// The coverage rule (A-006, D-182, R-055): the one module that decides which commits of a project's `main` the owner
// channel may publish (T-25 (1)); the owner channel reads it at each run, and `limen replay` judges each commit it
// recreates by it (R-134). A commit is covered by a `limen land` whose `landed` marker names where `main` was when it
// merged (rule (1)), by `limen replay` when it recreates a covered original with the same patch-id (T-22 (2)), by the
// trailer of the Limen command that made it when it changes nothing that command may not change (rule (2)), or, until
// R-065's `ticket commit`, by the temporary rule for ticket folders and the board (D-182 (1)); one that changes no path,
// by rule (1) alone. A commit that changes an owner file is covered by no rule here (R-135 adds the owner channel's
// own). A land that brought back a commit a hold moved off `main` covers nothing, so a held commit never rides on a
// later land (R-134 Decision 14). Publication moves `main` by fast-forward alone, so it stops before the first commit no
// rule covers, which it names with its reason. The repository the rule reads holds both tips; it reads it through the
// caller's git, so the owner channel's own clone and environment serve it, and so does the agents' checkout for
// `limen replay`.
import type { Landed } from "../job/record.ts";
import { isOwnerPath } from "./owner-files.ts";

/** The trailer by which a Limen command covers its own commit: `Limen-Command: <command> <argument>` (D-182 (2)). */
const TRAILER_KEY = "Limen-Command";
/**
 * The value of the one trailer of a commit `limen replay` recreates: `replay` and the full id of the original, which
 * replaces any trailer the original held, so rule (2)'s test of one trailer stands (R-134 Decision 10).
 */
const REPLAYED = /^replay ([0-9a-f]{40})$/;
/**
 * How many replays deep the rule follows a recreated commit to the original that covers it, a replay of a replay
 * included; a deeper chain is covered by no replay, so a cycle of forged trailers ends (R-134 Change 6).
 */
const REPLAY_DEPTH = 8;
/**
 * The digits of a held commit that its held branch's name keeps after the folder, `limen/held/<sha12>`, as the alert
 * and the owner's `hold` name the commit (R-134).
 */
export const HELD_DIGITS = 12;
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
 * ticket done` close tickets, so their closing commits change ticket folders and the board alone. R-065, R-066, R-070
 * and R-135 add their commands here; `limen replay` has a rule of its own (`replayCovered`), since what it may change is
 * its original's change, not a set of paths.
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

/** The trailer of a commit `limen replay` recreates from the commit `original`, its full id. */
export function replayTrailer(original: string): string {
	return `${TRAILER_KEY}: replay ${original}`;
}

/**
 * `message` with every `Limen-Command:` line of its last paragraph, where git reads trailers, left out, and that
 * paragraph too when nothing else is left of it, so the trailer `limen replay` adds is the commit's only one.
 */
export function withoutCommandTrailers(message: string): string {
	const paragraphs = message.trimEnd().split(/\n[ \t]*\n/);
	const last = (paragraphs.pop() ?? "").split("\n").filter((line) => !/^limen-command\s*:/i.test(line));
	return [...paragraphs, ...(last.length > 0 ? [last.join("\n")] : [])].join("\n\n");
}

/** Why a commit stops publication: no rule covers it, it changes an owner file, or the candidate left the tip. */
export const COVERAGE_REASONS = ["uncovered", "owner-files", "diverged"] as const;
export type CoverageReason = (typeof COVERAGE_REASONS)[number];
/**
 * The rule that covers a commit: `land`, rule (1); `replay`, a covered original that `limen replay` recreated with the
 * same patch-id; `command`, rule (2), its command's trailer; `ticket-folders`, the temporary rule of D-182 (1), which
 * R-065 removes.
 */
export type CoveringRule = "land" | "replay" | "command" | "ticket-folders";
/** What the rule says of one commit: the rule that covers it, or why none does. */
export type CommitJudgment = CoveringRule | Exclude<CoverageReason, "diverged">;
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
 * `landed` markers of the project's job records, live and archived; `held`, the names of the held branches after their
 * folder, each the first `HELD_DIGITS` hex digits of a commit a hold moved off `main` (R-134 Decision 14); and `git`,
 * the repository that holds both tips.
 */
export type Tips = {
	readonly git: GitReader;
	readonly base: string;
	readonly candidate: string;
	readonly markers: readonly Landed[];
	readonly held: readonly string[];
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
	const landed = landCovered(tips);
	let target = base;
	let previous: string | undefined;
	for (const tip of lines(git(["rev-list", "--first-parent", "--reverse", candidate, `^${base}`]))) {
		const before = previous === undefined ? [] : [`^${previous}`];
		for (const commit of lines(git(["rev-list", "--topo-order", "--reverse", tip, `^${base}`, ...before]))) {
			const judged = ruleOf(git, commit, landed, 0);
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
 * The judgment of each of `commits` alone, as the walk of `judgeTips` judges each commit it finds, against the markers,
 * the held branches and the published tip of `tips`: the per-commit judgment `limen replay` takes for the commits of a
 * held branch, so the one rule decides both what publication takes and what a replay recreates (R-134 Change 6, T-25
 * (1)).
 */
export function judgeCommits(
	tips: Omit<Tips, "candidate">,
	commits: readonly string[],
): ReadonlyMap<string, CommitJudgment> {
	const landed = landCovered(tips);
	return new Map(commits.map((commit) => [commit, ruleOf(tips.git, commit, landed, 0)]));
}

/**
 * The commits among `commits` that one of `held`, the names of the held branches after their folder, names: those whose
 * first `HELD_DIGITS` hex digits are such a name, so a name of another form names none (R-134 Decision 14). `limen
 * land` refuses a branch that reaches one, and rule (1) covers no land that brought one.
 */
export function heldAmong(commits: readonly string[], held: readonly string[]): readonly string[] {
	const names = new Set(held);
	return names.size === 0 ? [] : commits.filter((commit) => names.has(commit.slice(0, HELD_DIGITS)));
}

/**
 * The rule that covers `commit`, or why none does: an owner file first, which no rule of this module covers, then rule
 * (1) by `landed`, the commits the lands brought, then a replay of a covered original, then rule (2), then the
 * temporary rule. A commit that changes no path is covered by rule (1) alone: the other rules judge the paths or the
 * patch a commit changes, so with none they would publish an empty hand commit and its message unjudged (R-055,
 * Decision 14, F2). `depth` counts the replays the rule followed to get to `commit`.
 */
function ruleOf(git: GitReader, commit: string, landed: ReadonlySet<string>, depth: number): CommitJudgment {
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
	const values = commandValues(git, commit);
	if (replayCovered(git, { commit, values, depth }, landed)) {
		return "replay";
	}
	if (coveredByTrailer(values, paths)) {
		return "command";
	}
	return coveredUntilTicketCommit(paths) ? "ticket-folders" : "uncovered";
}

/**
 * The replay rule (T-22 (2), R-134 Change 6): a commit whose one `Limen-Command:` trailer is `replay <original>` is
 * covered when the repository holds the original as a commit, its own rule covers the original, within `REPLAY_DEPTH`
 * replays, and the patch-ids of the two diffs against their first parents are equal, so a replay brings exactly the
 * change its covered original brought. A forged trailer gains nothing: it covers only a commit that brings what a
 * covered commit brought.
 */
function replayCovered(
	git: GitReader,
	replayed: { readonly commit: string; readonly values: readonly string[]; readonly depth: number },
	landed: ReadonlySet<string>,
): boolean {
	const { commit, values, depth } = replayed;
	const original = replayedOf(values);
	if (original === undefined || depth >= REPLAY_DEPTH || !commitsAmong(git, [original]).has(original)) {
		return false;
	}
	const own = ruleOf(git, original, landed, depth + 1);
	if (own === "owner-files" || own === "uncovered") {
		return false;
	}
	const id = patchId(git, commit);
	return id !== undefined && id === patchId(git, original);
}

/** The original that the one trailer of `values` names as a `limen replay` of it, or undefined. */
function replayedOf(values: readonly string[]): string | undefined {
	return values.length === 1 ? REPLAYED.exec(values[0] ?? "")?.[1] : undefined;
}

/**
 * The original whose replay `commit` is by its one trailer, `Limen-Command: replay <original>`, or undefined; whether
 * it is one by content too is `patchId`'s to say.
 */
export function replayedFrom(git: GitReader, commit: string): string | undefined {
	return replayedOf(commandValues(git, commit));
}

/**
 * The diff of `commit` against its first parent, or against the empty tree for a root commit, as git's plumbing writes
 * it with the same words on every account, so no configuration of a repository changes it: binary files whole, no
 * rename, no external diff and no text conversion (R-134 Change 6). A land's merge is one change against its first
 * parent (R-134 Decision 4). `limen replay` applies it, and `patchId` hashes it.
 */
export function commitDiff(git: GitReader, commit: string): string {
	const words = ["diff-tree", "-p", "--binary", "--no-renames", "--no-ext-diff", "--no-textconv"];
	return git([...words, parentOf(git, commit), commit]);
}

/** The stable patch-id of the diff of `commit` (`commitDiff`); undefined for a commit that changes nothing. */
export function patchId(git: GitReader, commit: string): string | undefined {
	const diff = commitDiff(git, commit);
	if (diff === "") {
		return undefined;
	}
	const [id] = git(["patch-id", "--stable"], diff).trim().split(" ");
	return id || undefined;
}

/**
 * Rule (1): the commits a land brought, each reachable from a marker's `sha` and not from its `from`, where `main` was
 * when that land merged, so a commit `main` held before the merge never rides on it (R-055, Decision 1). A marker
 * without `from`, or whose commits the repository lacks, covers nothing. Only the commits not reachable from `base` are
 * read: a marker whose `sha` is published covers nothing that is not published already. A marker whose commits hold a
 * commit that a held branch of `held` names covers nothing either: the hold moved that commit off `main`, and a land
 * of a job that branched after it brings it back with `from` before it, so it would ride on that land, published, and a
 * replay of that land would recreate it under a valid patch-id (R-134 Decision 14). A land that did not bring it, as one
 * from the held commit itself, stays covered, so `limen replay` recreates it.
 */
function landCovered(judged: Omit<Tips, "candidate">): ReadonlySet<string> {
	const { git, base, markers, held } = judged;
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
		const brought = lines(git(["rev-list", sha, `^${from}`, `^${base}`]));
		if (heldAmong(brought, held).length > 0) {
			continue;
		}
		for (const commit of brought) {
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
 * The values of the `Limen-Command:` trailers of `commit`'s message, in order. Git reads the trailers, so a line in the
 * middle of the message is none.
 */
function commandValues(git: GitReader, commit: string): readonly string[] {
	const format = `--format=%(trailers:key=${TRAILER_KEY},valueonly,separator=%x00)`;
	return git(["log", "-1", "--no-show-signature", "--no-notes", format, commit])
		.replace(/\n$/, "")
		.split("\0")
		.filter(Boolean);
}

/**
 * Rule (2): a commit whose message holds exactly one `Limen-Command:` trailer, of the values `values`, that names a
 * command of `COMMANDS` with an argument is covered when every path it changes, `paths`, is one that command may
 * change (D-182 (2)).
 */
function coveredByTrailer(values: readonly string[], paths: readonly string[]): boolean {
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
	const from = parentOf(git, commit);
	return git(["diff-tree", "-r", "--no-renames", "--name-only", "-z", from, commit]).split("\0").filter(Boolean);
}

/** The first parent of `commit`, or the empty tree for a root commit, which a diff of the commit starts from. */
function parentOf(git: GitReader, commit: string): string {
	const [, parent] = lines(git(["rev-list", "--parents", "--max-count=1", commit]))[0]?.split(" ") ?? [];
	return parent ?? git(["hash-object", "-t", "tree", "--stdin"], "").trim();
}

/** The non-empty lines of `text`. */
function lines(text: string): string[] {
	return text.split("\n").filter(Boolean);
}
