// The leftover registry, its listing and its drop, on temporary directories with a fixture registry.
import assert from "node:assert/strict";
import {
	existsSync,
	lstatSync,
	mkdirSync,
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, isAbsolute, join, normalize } from "node:path";
import { after, test } from "node:test";
import { packageRoot } from "../../src/project/inherit.ts";
import { dropLeftovers, LEFTOVERS, type Leftover, listLeftovers } from "../../src/project/leftovers.ts";
import { NAMED_OWNER_PATHS } from "../../src/project/owner-files.ts";

const roots: string[] = [];
after(() => {
	for (const root of roots) {
		rmSync(root, { recursive: true, force: true });
	}
});

function project(): string {
	const root = mkdtempSync(join(tmpdir(), "limen-leftovers-"));
	roots.push(root);
	return root;
}

function write(root: string, path: string, text: string): void {
	mkdirSync(dirname(join(root, path)), { recursive: true });
	writeFileSync(join(root, path), text);
}

function packaged(source: string): string {
	return readFileSync(join(packageRoot(), source), "utf8");
}

/**
 * A registry path names something strictly inside the project, in normal form with no trailing slash (so the overlap
 * rule can compare paths by prefix), and never Git's own data, except a hook directly in `.git/hooks/` on an entry
 * with a marker: the marker keeps a hook Limen did not write from being listed or dropped.
 */
function insideProject(path: string, marker?: string): boolean {
	return (
		path !== "" &&
		path !== "." &&
		!isAbsolute(path) &&
		normalize(path) === path &&
		!path.endsWith("/") &&
		!path.split("/").includes("..") &&
		(/^\.git\/hooks\/[^/]+$/.test(path) ? marker !== undefined : path !== ".git" && !path.startsWith(".git/"))
	);
}

/**
 * Each pair where a registry path equals, lies under or holds another registry path or a project context or owner
 * file. Such a pair does two kinds of harm. First, an entry that holds a project file deletes a file the project
 * needs, which the drop must keep (R-001, Change item 3), and it does so silently, because no listed line names that
 * file. Second, the list names one file twice, and the drop fails on its second removal.
 */
function overlaps(registry: readonly string[], kept: readonly string[]): string[] {
	const found: string[] = [];
	for (const [index, path] of registry.entries()) {
		for (const other of [...registry.slice(index + 1), ...kept]) {
			if (path === other || other.startsWith(`${path}/`) || path.startsWith(`${other}/`)) {
				found.push(`${path} overlaps ${other}`);
			}
		}
	}
	return found;
}

/** The roles of the package and the two a cut removed, whose project copies no code reads since R-040. */
const ROLES = ["coordinator", "group-member", "judge", "keeper", "quality", "researcher", "reviewer", "worker"];
const REMOVED_ROLES = ["picture", "scout"];
/** The project copies of Limen's texts that R-040 leaves unread: the register and a file per role. */
const ROLE_TEXTS = [
	".agents/limen/communication.md",
	...[...ROLES, ...REMOVED_ROLES].map((role) => `.agents/limen/${role}.md`),
];
const ROLE_TEXTS_FEATURE = "role texts from the package (R-040)";

const FILE = { path: "cut-file.json", feature: "a cut file" };
const DIRECTORY = { path: "cut-dir", feature: "a cut directory" };
const LINK = { path: "cut-link", feature: "a cut symlink" };
const MISSING = { path: "never-made", feature: "a leftover the project does not have" };
const HOOK = { path: ".git/hooks/cut-hook", feature: "a cut hook", marker: "# written by the cut feature " };

test("listLeftovers lists registry entries present as a file, a directory or a symlink and skips a missing one", () => {
	const root = project();
	write(root, FILE.path, "{}\n");
	mkdirSync(join(root, DIRECTORY.path));
	// A dangling link still counts: the entry is checked with lstat, not by following the link.
	symlinkSync("gone-target", join(root, LINK.path));
	assert.deepEqual(listLeftovers(root, [DIRECTORY, FILE, LINK, MISSING]), [DIRECTORY, FILE, LINK]);
});

test("listLeftovers lists an AGENTS.md identical to the package's coordinator manual", () => {
	const root = project();
	write(root, "AGENTS.md", packaged("templates/manual.md"));
	assert.deepEqual(listLeftovers(root, []), [
		{ path: "AGENTS.md", feature: "identical copy of the package's templates/manual.md" },
	]);
});

// A-042: a changed AGENTS.md is the project's own context, which reaches every role beside Limen's text.
test("listLeftovers never lists a changed AGENTS.md", () => {
	const root = project();
	write(root, "AGENTS.md", `${packaged("templates/manual.md")}\nA project rule.\n`);
	assert.deepEqual(listLeftovers(root), []);
});

// A-039, A-042: every Limen text comes from the package, so the project's register and role files are read by nothing.
test("listLeftovers lists .agents/limen/communication.md and every role's .agents/limen/<role>.md, each changed, as leftovers of role texts from the package", () => {
	const root = project();
	for (const path of ROLE_TEXTS) {
		write(root, path, "# The project's own text\n");
	}
	assert.deepEqual(
		listLeftovers(root),
		ROLE_TEXTS.toSorted().map((path) => ({ path, feature: ROLE_TEXTS_FEATURE })),
	);
});

test("dropLeftovers removes the project's register and role files and keeps its styleguide", () => {
	const root = project();
	for (const path of [...ROLE_TEXTS, ".agents/limen/styleguide.md"]) {
		write(root, path, "# The project's own text\n");
	}
	dropLeftovers(root);
	assert.deepEqual(
		[ROLE_TEXTS.filter((path) => existsSync(join(root, path))), existsSync(join(root, ".agents/limen/styleguide.md"))],
		[[], true],
	);
});

test("listLeftovers sorts registry entries and template copies together by path", () => {
	const root = project();
	const late = { path: "zz-cut", feature: "a late cut" };
	const early = { path: ".cut-early", feature: "an early cut" };
	write(root, late.path, "late\n");
	write(root, early.path, "early\n");
	write(root, "AGENTS.md", packaged("templates/manual.md"));
	assert.deepEqual(
		listLeftovers(root, [late, early]).map((entry) => entry.path),
		[".cut-early", "AGENTS.md", "zz-cut"],
	);
});

test("dropLeftovers removes a directory with its content and a symlink without its target", () => {
	const root = project();
	write(root, `${DIRECTORY.path}/nested/state.json`, "{}\n");
	write(root, "kept-target/inner.txt", "kept\n");
	symlinkSync("kept-target", join(root, LINK.path));
	assert.deepEqual(dropLeftovers(root, [DIRECTORY, LINK]), [DIRECTORY, LINK]);
	assert.equal(lstatSync(join(root, DIRECTORY.path), { throwIfNoEntry: false }), undefined);
	assert.equal(lstatSync(join(root, LINK.path), { throwIfNoEntry: false }), undefined);
	assert.equal(readFileSync(join(root, "kept-target/inner.txt"), "utf8"), "kept\n");
});

test("dropLeftovers reports each removal before the next one, so a later failure keeps the earlier report", () => {
	const root = project();
	// The second entry lies under the first, so its removal fails with ENOENT once the first removal took it.
	const outer = { path: "cut", feature: "an outer cut" };
	const inner = { path: "cut/inner.json", feature: "an inner cut" };
	write(root, inner.path, "{}\n");
	const reported: Leftover[] = [];
	assert.throws(() => dropLeftovers(root, [outer, inner], (entry) => reported.push(entry)), { code: "ENOENT" });
	assert.deepEqual(reported, [outer]);
});

test("dropLeftovers removes a hook that holds the entry's marker and keeps one that does not", () => {
	const marked = project();
	const unmarked = project();
	write(marked, HOOK.path, `#!/bin/sh\n${HOOK.marker}{"branch":"main"}\nexit 0\n`);
	write(unmarked, HOOK.path, "#!/bin/sh\n# the project's own hook\nexit 0\n");
	assert.deepEqual([dropLeftovers(marked, [HOOK]), dropLeftovers(unmarked, [HOOK])], [[HOOK], []]);
	assert.deepEqual(
		[existsSync(join(marked, HOOK.path)), readFileSync(join(unmarked, HOOK.path), "utf8")],
		[false, "#!/bin/sh\n# the project's own hook\nexit 0\n"],
	);
});

test("listLeftovers finds a marked entry only as a regular file, never as a directory or a symlink", () => {
	const directory = project();
	const link = project();
	mkdirSync(join(directory, HOOK.path), { recursive: true });
	// The link's target holds the marker; the entry still counts only for a regular file at the path itself.
	write(link, "target", `${HOOK.marker}\n`);
	mkdirSync(join(link, dirname(HOOK.path)), { recursive: true });
	symlinkSync(join(link, "target"), join(link, HOOK.path));
	assert.deepEqual([listLeftovers(directory, [HOOK]), listLeftovers(link, [HOOK])], [[], []]);
});

test("listLeftovers finds no marked entry under a .git file, as in a job worktree", () => {
	const root = project();
	// A worktree's `.git` is a file naming the shared Git folder, so nothing can lie below it.
	write(root, ".git", "gitdir: /elsewhere/.git/worktrees/job\n");
	assert.deepEqual(listLeftovers(root, [HOOK]), []);
});

// R-102, D-097 (6) (b): the coordinator registration went with the seat rules, its one reader, so nothing reads its
// folder any more.
test("listLeftovers names a .limen/coordinators folder as a leftover of the cut seat rules", () => {
	const root = project();
	write(root, ".limen/coordinators/s1/pid", "4242\n");
	assert.deepEqual(listLeftovers(root), [{ path: ".limen/coordinators", feature: "seat rules (R-102)" }]);
});

// A-044: the project reminders went with the task note, their one reader, so nothing reads the file any more.
test("listLeftovers names a .agents/limen/reminders.md as a leftover of the cut task note", () => {
	const root = project();
	write(root, ".agents/limen/reminders.md", "- Every migration has a down step.\n");
	assert.deepEqual(listLeftovers(root), [{ path: ".agents/limen/reminders.md", feature: "the task note (R-042)" }]);
});

// A-062, R-057: the poller writes nothing in the project any more, so its claim copies and its poll lock there are read
// by nothing.
test("listLeftovers names .limen/github/claims and .limen/github/poll.lock as leftovers of the cut claim mirror", () => {
	const root = project();
	write(root, ".limen/github/claims/104.json", "{}\n");
	write(root, ".limen/github/poll.lock", "999999999\n");
	write(root, ".limen/github/binding.json", "{}\n");
	assert.deepEqual(listLeftovers(root), [
		{ path: ".limen/github/claims", feature: "the claim mirror (R-057)" },
		{ path: ".limen/github/poll.lock", feature: "the claim mirror (R-057)" },
	]);
});

// R-130 Decision 1: the start tool loads the coordinator's hooks under --no-extensions, so nothing loads a project's
// copy of the stub, edited or not.
test("listLeftovers names an edited .pi/extensions/limen.ts as a leftover of the cut project stub", () => {
	const root = project();
	write(root, ".pi/extensions/limen.ts", "// The project's edit of the loader an older limen init wrote.\n");
	assert.deepEqual(listLeftovers(root), [{ path: ".pi/extensions/limen.ts", feature: "the project stub (R-130)" }]);
});

// A-033, R-132: every job's wake is the project's coordinator's, so the subscriber folder each spawn made in its job's
// notify/ is read by nothing; the job's other receipts stay.
test("listLeftovers names the subscriber folder of each job folder as a leftover of the cut subscriptions, and the drop keeps the other receipts", () => {
	const root = project();
	write(root, ".limen/jobs/2026-11-30-b-2b3c4d5e/notify/subscribers/session-1", "2026-11-30T10:00:00.000Z\n");
	mkdirSync(join(root, ".limen/jobs/2026-11-30-a-1a2b3c4d/notify/subscribers"), { recursive: true });
	write(root, ".limen/jobs/2026-11-30-a-1a2b3c4d/notify/delivered/session-1", "");
	write(root, ".limen/jobs/2026-11-30-c-3c4d5e6f/notify/ready", "1\n");
	const [feature, of] = ["per-session wake subscriptions (R-132)", ".limen/jobs/*/notify/subscribers"];
	const found = [
		{ path: ".limen/jobs/2026-11-30-a-1a2b3c4d/notify/subscribers", feature, of },
		{ path: ".limen/jobs/2026-11-30-b-2b3c4d5e/notify/subscribers", feature, of },
	];
	assert.deepEqual(listLeftovers(root), found);
	assert.deepEqual([dropLeftovers(root), listLeftovers(root)], [found, []]);
	assert.deepEqual(
		[
			".limen/jobs/2026-11-30-a-1a2b3c4d/notify/delivered/session-1",
			".limen/jobs/2026-11-30-c-3c4d5e6f/notify/ready",
		].map((path) => existsSync(join(root, path))),
		[true, true],
	);
});

/** A handoff archive, which `limen handoff show` reads and no leftover entry names. */
const HANDOFF_ARCHIVE = ".limen/handoffs/2026-11-30T10-00-00-000Z.md";

/** The seat handoff extension's note and trigger file, and an archive beside them, in a new project; its root. */
function handoffProject(): string {
	const root = project();
	write(root, ".limen/coordinator-handoff.md", "Done: F012. Next: F013.\n");
	write(root, ".limen/coordinator-handoff.request", "");
	write(root, HANDOFF_ARCHIVE, "an archived note\n");
	return root;
}

// A-009, R-052: the coordinator hands off through its tool, so the seat extension's note and trigger file are read by
// nothing, and the archives beside them stay for `limen handoff show`.
test("listLeftovers names the handoff extension's note and trigger file, and no handoff archive", () => {
	const feature = "the seat's handoff extension (R-052)";
	assert.deepEqual(listLeftovers(handoffProject()), [
		{ path: ".limen/coordinator-handoff.md", feature },
		{ path: ".limen/coordinator-handoff.request", feature },
	]);
});

test("dropLeftovers removes the handoff extension's note and trigger file and keeps the handoff archives", () => {
	const root = handoffProject();
	dropLeftovers(root);
	assert.deepEqual(
		[".limen/coordinator-handoff.md", ".limen/coordinator-handoff.request", HANDOFF_ARCHIVE].map((path) =>
			existsSync(join(root, path)),
		),
		[false, false, true],
	);
});

test("dropLeftovers removes .pi/extensions/limen.ts and keeps the project's other files under .pi/", () => {
	const root = project();
	const kept = [".pi/extensions/own.ts", ".pi/settings.json"];
	for (const path of [".pi/extensions/limen.ts", ...kept]) {
		write(root, path, "{}\n");
	}
	dropLeftovers(root);
	assert.deepEqual(
		[".pi/extensions/limen.ts", ...kept].map((path) => existsSync(join(root, path))),
		[false, true, true],
	);
});

test("dropLeftovers removes the claim mirror's folder and poll lock and keeps the binding and the no-job answers", () => {
	const root = project();
	const kept = [".limen/github/binding.json", ".limen/github/outcomes/104.json"];
	for (const path of [".limen/github/claims/104.json", ".limen/github/poll.lock", ...kept]) {
		write(root, path, "{}\n");
	}
	dropLeftovers(root);
	assert.deepEqual(
		[".limen/github/claims", ".limen/github/poll.lock", ...kept].map((path) => existsSync(join(root, path))),
		[false, false, true, true],
	);
});

test("a second dropLeftovers call removes nothing", () => {
	const root = project();
	write(root, FILE.path, "{}\n");
	write(root, "README.md", "the project's own file\n");
	assert.deepEqual(dropLeftovers(root, [FILE]), [FILE]);
	assert.deepEqual(dropLeftovers(root, [FILE]), []);
	assert.equal(existsSync(join(root, "README.md")), true);
});

test("every LEFTOVERS entry has a normalised relative path inside the project, outside .git/ but for a marked hook, and a feature", () => {
	for (const entry of LEFTOVERS) {
		assert.ok(
			insideProject(entry.path, entry.marker),
			`registry path ${JSON.stringify(entry.path)} is not inside the project`,
		);
		assert.notEqual(entry.feature.trim(), "", `registry path ${entry.path} names no feature`);
		assert.notEqual(entry.marker?.trim(), "", `registry path ${entry.path} has an empty marker`);
	}
});

test("LEFTOVERS entries overlap neither each other nor a named owner path", () => {
	assert.deepEqual(
		overlaps(
			LEFTOVERS.map((entry) => entry.path),
			NAMED_OWNER_PATHS,
		),
		[],
	);
});

test("the registry path rule rejects absolute, parent, unnormalised, root and .git/ paths", () => {
	const rejected = [
		"",
		".",
		"/etc/passwd",
		"..",
		"../outside",
		"a/../b",
		"./a",
		"a//b",
		"a/b/",
		".git",
		".git/config",
		".git/hooks/reference-transaction",
	];
	assert.deepEqual(
		rejected.filter((path) => insideProject(path)),
		[],
	);
	const accepted = ["AGENTS.md", ".limen/cut-feature.json", ".gitignore", ".github/workflows/ci.yml"];
	assert.deepEqual(
		accepted.filter((path) => !insideProject(path)),
		[],
	);
});

test("the registry path rule accepts a path under .git/ only as .git/hooks/<name> on an entry with a marker", () => {
	const marker = "# written by the cut feature ";
	const rejected = [
		".git",
		".git/config",
		".git/hooks",
		".git/hooks/",
		".git/hooks/a/b",
		".git/hooksx/a",
		".git/info/a",
	];
	assert.deepEqual(
		rejected.filter((path) => insideProject(path, marker)),
		[],
	);
	assert.deepEqual(
		[insideProject(".git/hooks/reference-transaction", marker), insideProject(".git/hooks/reference-transaction")],
		[true, false],
	);
});

// D-181: a registered leftover under .agents/limen/ stays droppable, so the rule keeps the named owner paths, not the
// whole folder.
test("the overlap rule flags an equal path, a path under another entry or a named owner path, and a path that holds one", () => {
	const bad: Array<readonly string[]> = [
		["cut", "cut"],
		["cut", "cut/inner.json"],
		["cut/inner.json", "cut"],
		["AGENTS.md"],
		["AGENTS.md/inner"],
		["CLAUDE.md"],
		[".agents"],
		[".agents/limen"],
		[".agents/limen/routes.json"],
		[".claude"],
		[".claude/settings.json"],
	];
	assert.deepEqual(
		bad.filter((registry) => overlaps(registry, NAMED_OWNER_PATHS).length === 0),
		[],
	);
	const good: Array<readonly string[]> = [
		["cut", "cut-other"],
		["AGENTS.md.old"],
		[".agents/limen/cut.json"],
		[".claude-old"],
	];
	assert.deepEqual(
		good.filter((registry) => overlaps(registry, NAMED_OWNER_PATHS).length > 0),
		[],
	);
});
