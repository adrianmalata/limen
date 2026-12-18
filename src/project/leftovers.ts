// The one owner of leftover files: what cut features leave in a project. `limen status` lists them and
// `limen init --drop-leftovers` removes them (A-042), so the owner checks the list before anything goes.
import { type Dirent, lstatSync, readdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { join } from "node:path";
import { hasCode } from "../system-error.ts";
import { packageRoot } from "./limen-package.ts";

/**
 * A file or directory that a cut feature left in a project; `path` is relative to the project root. With a `marker`,
 * the entry is found only as a regular file whose text holds the marker, so a file Limen did not write is never
 * listed or dropped. A `*` segment of `path` stands for each folder in its place, as each job folder of `.limen/jobs`,
 * and the list names each such path it finds, with that registry path as its `of`, by which `limen status` counts
 * them on one line (R-132 Decision 10, F5).
 */
export type Leftover = {
	readonly path: string;
	readonly feature: string;
	readonly marker?: string;
	readonly of?: string;
};
/** The segment of a registry path that stands for each folder in its place. */
const EACH_FOLDER = "*";

/**
 * The project file that is a leftover only while it is byte-identical to the package file it copies: an `AGENTS.md`
 * that copies the coordinator manual. A changed one is the project's own context and stays (A-042). `AGENTS.md` is an
 * owner file, so the drop of a copy, as of a leftover under `.agents/limen/`, reaches `main` only through the owner
 * channel (D-181).
 */
const IDENTICAL_COPIES = [["AGENTS.md", "templates/manual.md"]] as const;

/**
 * Each role whose project copy `.agents/limen/<role>.md` R-040 leaves unread: the package's roles as R-040 named them,
 * a group's team then `coordinator` (R-208 renamed it `team`, which no project copy ever had), and three cut ones, the
 * spec role's among them since R-165, each by the name an older Limen gave its copy.
 */
const ROLE_COPIES = [
	"coordinator",
	"group-member",
	"judge",
	"quality",
	"researcher",
	"reviewer",
	"worker",
	"keeper",
	"picture",
	"scout",
] as const;
const ROLE_TEXTS = "role texts from the package (R-040)";
const HANDOFF_EXTENSION = "the seat's handoff extension (R-052)";

/**
 * The registry: every path a cut feature leaves behind, with the feature in plain words and the ticket that cut it,
 * e.g. the feature `finish webhooks (R-002)`. Each cut ticket appends its own entries. An entry never equals, lies
 * under or holds another entry or a named owner path (`NAMED_OWNER_PATHS`, src/project/owner-files.ts; checked in
 * `test/project/leftovers.test.ts`). First, an entry that holds one would silently delete an owner file the drop must
 * keep. Second, an overlap lists one file twice, and the drop fails on its second removal. A registered leftover under
 * `.agents/limen/` is an owner file too, which the rule keeps droppable by naming the owner files instead of their
 * folder (D-181): the drop takes it from the checkout, and its deletion reaches `main` only through the owner channel.
 * An entry lies outside Git's own data, except a hook directly in `.git/hooks/` that Limen wrote; such an entry carries
 * the line Limen wrote into it as its marker, so the project's own hook of that name stays.
 */
export const LEFTOVERS: readonly Leftover[] = [
	// The webhook targets and their bearer tokens (A-027).
	{ path: ".limen/finish-webhook.env", feature: "finish webhooks (R-002)" },
	{ path: ".limen/outbox", feature: "finish webhooks (R-002)" },
	{ path: ".limen/webhook-rejected", feature: "finish webhooks (R-002)" },
	{ path: ".limen/coordinator-events", feature: "coordinator signals (R-002)" },
	// The mirror's config, on or parked, and the project's override of the cut templates/linear.md.
	{ path: "spec/linear.md", feature: "the Linear mirror (R-003)" },
	{ path: "spec/linear.md.off", feature: "the Linear mirror (R-003)" },
	{ path: ".agents/limen/linear.md", feature: "the Linear mirror (R-003)" },
	// The stub `limen init` copied for OMP coordinators; the folders around it may hold the project's own files.
	{ path: ".omp/extensions/limen.ts", feature: "the OMP engine (R-004)" },
	// The stub `limen init` copied for Pi coordinators, which loaded the hooks from a package that a variable or PATH
	// chose (A-025). The start tool passes every hook under --no-extensions, so no copy loads, edited or not (R-130
	// Decision 1); the folders around it may hold the project's own files.
	{ path: ".pi/extensions/limen.ts", feature: "the project stub (R-130)" },
	// The planning source `limen planning` stored; every project now commits its planning files, and nothing reads it.
	{ path: ".limen/planning-source", feature: "private planning (R-006)" },
	// The page `picture build` wrote beside the dataset by default; the dataset itself stays.
	{ path: ".limen/picture/map.html", feature: "the Picture viewer (R-007)" },
	// The last refresh job's id, the lock of one pass, and the log of the passes the watch hook started.
	{ path: ".limen/picture/job", feature: "the map jobs (R-007)" },
	{ path: ".limen/picture/tick.lock", feature: "the map jobs (R-007)" },
	{ path: ".limen/picture-watch.log", feature: "the map jobs (R-007)" },
	// The map watch's hook (R-007) is no entry: the hook on main takes its place, and limen init and limen migrate
	// replace it (src/project/main-guard.ts, R-156).
	// The coordinators' registrations, which only `limen rule` read, and the refusal each one held (D-097 (6) (b)).
	{ path: ".limen/coordinators", feature: "seat rules (R-102)" },
	// The project's register and role prompts, which replaced the package's; every Limen text now comes from the
	// package, so nothing reads them, changed or not (A-039, A-042).
	{ path: ".agents/limen/communication.md", feature: ROLE_TEXTS },
	...ROLE_COPIES.map((role) => ({ path: `.agents/limen/${role}.md`, feature: ROLE_TEXTS })),
	// The project reminders: only the task note's prompts, steers and check read them, and A-044 cut all three.
	{ path: ".agents/limen/reminders.md", feature: "the task note (R-042)" },
	// The poller's copies of its claims and its poll lock, which it now keeps in its own state only (A-062, D-164).
	{ path: ".limen/github/claims", feature: "the claim mirror (R-057)" },
	{ path: ".limen/github/poll.lock", feature: "the claim mirror (R-057)" },
	// The Pi sessions a job's wake went to, which each spawn made in its job's folder; every job's wake is the project's
	// registered coordinator's now (A-033), and the job's other receipts in notify/ stay.
	{ path: `.limen/jobs/${EACH_FOLDER}/notify/subscribers`, feature: "per-session wake subscriptions (R-132)" },
	// The note and the trigger file of the seat's handoff extension, which any job could write (A-009); the coordinator
	// hands off through its `handoff` tool now, and the archives in .limen/handoffs/ stay for `limen handoff show`.
	{ path: ".limen/coordinator-handoff.md", feature: HANDOFF_EXTENSION },
	{ path: ".limen/coordinator-handoff.request", feature: HANDOFF_EXTENSION },
];

/**
 * The registry entries present under `root`, plus an `AGENTS.md` that is byte-identical to the package's coordinator
 * manual, sorted by path. It only reads the project and the package, never Git history. `lstat` with
 * `throwIfNoEntry: false` makes a missing path the one expected absence; any other error propagates.
 */
export function listLeftovers(root: string, registry: readonly Leftover[] = LEFTOVERS): readonly Leftover[] {
	const found = registry.flatMap((entry) => eachPath(root, entry)).filter((entry) => present(root, entry));
	const packaged = packageRoot();
	for (const [path, source] of IDENTICAL_COPIES) {
		if (identicalCopy(join(root, path), join(packaged, source))) {
			found.push({ path, feature: `identical copy of the package's ${source}` });
		}
	}
	return found.toSorted(byPath);
}

/**
 * Removes every entry `listLeftovers` finds, a directory with its content, a symlink but never its target. `dropped`
 * hears of each entry right after its removal, so a removal that fails later leaves a report of the earlier ones.
 */
export function dropLeftovers(
	root: string,
	registry: readonly Leftover[] = LEFTOVERS,
	dropped?: (entry: Leftover) => void,
): readonly Leftover[] {
	const found = listLeftovers(root, registry);
	for (const entry of found) {
		rmSync(join(root, entry.path), { recursive: true });
		dropped?.(entry);
	}
	return found;
}

/**
 * The entries `entry` stands for under `root`: itself, or, for a path with a `*` segment, one for each folder in that
 * place, sorted, with the segment replaced by its name and the registry path kept as `of`. A folder above it that is
 * missing, or no folder, holds none,
 * the expected absences; any other error propagates.
 */
function eachPath(root: string, entry: Leftover): Leftover[] {
	const segments = entry.path.split("/");
	const at = segments.indexOf(EACH_FOLDER);
	if (at === -1) {
		return [entry];
	}
	let names: Dirent[];
	try {
		names = readdirSync(join(root, ...segments.slice(0, at)), { withFileTypes: true });
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR")) {
			return [];
		}
		throw error;
	}
	return names
		.filter((name) => name.isDirectory())
		.map((name) => name.name)
		.sort()
		.flatMap((name) =>
			eachPath(root, {
				...entry,
				path: [...segments.slice(0, at), name, ...segments.slice(at + 1)].join("/"),
				of: entry.of ?? entry.path,
			}),
		);
}

/**
 * An entry without a marker is present in any form. A marked entry is present only as a regular file that holds its
 * marker. Its folders are checked first, from the root down: in a job worktree `.git` is a file, and a path below a
 * file is no entry, not an error.
 */
function present(root: string, entry: Leftover): boolean {
	const path = join(root, entry.path);
	if (entry.marker === undefined) {
		return lstatSync(path, { throwIfNoEntry: false }) !== undefined;
	}
	let folder = root;
	for (const name of entry.path.split("/").slice(0, -1)) {
		folder = join(folder, name);
		if (statSync(folder, { throwIfNoEntry: false })?.isDirectory() !== true) {
			return false;
		}
	}
	return (
		lstatSync(path, { throwIfNoEntry: false })?.isFile() === true && readFileSync(path, "utf8").includes(entry.marker)
	);
}

/**
 * Only a regular file can be a copy; a symlink or a directory at the copy's path is the project's own. The package
 * ships the file each copy copies, so a missing one is a broken install and throws.
 */
function identicalCopy(project: string, template: string): boolean {
	return (
		lstatSync(project, { throwIfNoEntry: false })?.isFile() === true &&
		readFileSync(project).equals(readFileSync(template))
	);
}

/** Code-unit order, so the list reads the same under every locale. */
function byPath(left: Leftover, right: Leftover): number {
	return Number(left.path > right.path) - Number(left.path < right.path);
}
