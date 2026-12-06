// The owner files (gate 2 §2, A-011 (b), A-095, D-181 (6)): the files of a project that only the owner channel
// changes, so that no job raises its own limits, rewrites the rules every later role reads, or plants a hook for later
// engines (z. 16). It is the one policy of them (T-25 (1)): land refuses a job branch that touches one, the leftovers'
// overlap rule keeps the named ones, and the owner channel's coverage rule reads the same predicate (R-055). The set is
// three plain shapes, so it needs no glob package (T-12); the hook on `main` writes the same three into its shell text
// (src/project/main-guard.ts, R-156), so its refusal names an owner file as this predicate does.

/** The folders every path of which is an owner file: Limen's settings and texts, and Claude Code's project settings. */
export const OWNER_FOLDERS: readonly string[] = [".agents/limen", ".claude"];

/** The owner files at the repository's root alone; the same name deeper down is the project's own file. */
export const ROOT_FILES: readonly string[] = ["AGENTS.md", "spec/vision.md"];

/** The names that are owner files at any depth, since Claude Code loads each one it finds (D-181 (6)). */
export const ANY_DEPTH: ReadonlySet<string> = new Set(["CLAUDE.md", "CLAUDE.local.md"]);

/**
 * The owner paths by name: the files gate 2 §2 names, `CLAUDE.md`, and the folder `.claude`. No leftover may equal,
 * hold or lie under one, so a drop never takes one (src/project/leftovers.ts).
 */
export const NAMED_OWNER_PATHS: readonly string[] = [
	".agents/limen/limits.json",
	".agents/limen/routes.json",
	".agents/limen/styleguide.md",
	".claude",
	"AGENTS.md",
	"CLAUDE.md",
	"spec/vision.md",
];

/**
 * Whether the repository-relative POSIX path `path` is an owner file: it lies in an owner folder; it is a root owner
 * file or an owner folder, or a folder on the way to one (`.agents`, `spec`) as the whole path; or its last part is a
 * name that is an owner file at any depth. A diff path equal to a folder's name is a file, a link or a submodule at
 * that name, which would put another tree under the owner paths below it, so only such a branch is refused, never a
 * change inside `spec/` (R-054, Decision 4).
 */
export function isOwnerPath(path: string): boolean {
	if (ANY_DEPTH.has(path.slice(path.lastIndexOf("/") + 1))) {
		return true;
	}
	const onTheWay = [...OWNER_FOLDERS, ...ROOT_FILES].some((owned) => owned === path || owned.startsWith(`${path}/`));
	return onTheWay || OWNER_FOLDERS.some((folder) => path.startsWith(`${folder}/`));
}
