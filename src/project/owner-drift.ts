// The report of a project's owner files that its checkout holds and its readers do not take (R-137 Change 4, step 5.1):
// each owner file (src/project/owner-files.ts) and the board, `spec/build.md`, whose text in the checkout's worktree
// differs from the published copy, which every reader of prompts and settings takes (A-011 (a), T-03), and each module
// switch on only in the checkout. While a project has no copy, before step 5.1's install makes it, it compares with
// the checkout's HEAD, which the last hand push publishes (R-137 Decision 5). `limen migrate` prints it, so the owner
// commits or lands each such edit before it goes unread; it reads the files as data to compare, takes no setting from
// the checkout, and writes nothing.
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join, relative } from "node:path";
import { shownField } from "../boundary.ts";
import { missingPath } from "../system-error.ts";
import { checkoutFiles, fileAtHead, hasCommit, headChanges, isGitRepository, untrackedFiles } from "./git.ts";
import { limitsOf, PLANT_LIMITS } from "./limits.ts";
import type { Module } from "./modules.ts";
import { isOwnerPath } from "./owner-files.ts";
import { missingCopy, promptRoot } from "./published-copy.ts";

/** The board, which the report compares beside the owner files, since the coordinator's digest reads it (R-133). */
const BOARD = "spec/build.md";

/** What the checkout is compared with: the published copy, or its HEAD while the project has no copy. */
type Reference = "the published copy" | "HEAD";

/**
 * A path in which the checkout differs: both hold it with other content (`differs`), only the checkout holds it
 * (`checkout`), or only what it is compared with does (`reference`).
 */
type FileDrift = { readonly path: string; readonly how: "differs" | "checkout" | "reference" };

/**
 * The report: what the checkout was compared with, each path in which it differs, by path, and each module it switches
 * on that the reference does not; or, for a root that is no Git repository, which has no published main and no HEAD
 * (D-181 (3)), that nothing was compared, so no line is read as no difference (T-01).
 */
export type OwnerDrift =
	| {
			readonly compared: Reference;
			readonly files: readonly FileDrift[];
			readonly switches: readonly Module[];
	  }
	| { readonly compared: "nothing"; readonly root: string };

/** Whether `path`, relative to the project's root, is one the report compares: an owner file or the board. */
function compared(path: string): boolean {
	return isOwnerPath(path) || path === BOARD;
}

/**
 * The drift of the checkout of the project at `root` (its real path): against its published copy when it has one,
 * else against its HEAD, and nothing compared in a root that is no Git repository. A copy's damaged link is BAD_DATA,
 * as for every reader of the copy, and a git that fails is the environment's.
 */
export function ownerDrift(root: string): OwnerDrift {
	if (!isGitRepository(root)) {
		return { compared: "nothing", root };
	}
	return missingCopy(root) === undefined ? againstCopy(root, promptRoot(root)) : againstHead(root);
}

/**
 * The drift against the copy at `copy`: every compared path that git does not ignore in the checkout, or that the copy
 * holds, read on both sides (`entryOf`), and the switches of the two limits files.
 */
function againstCopy(root: string, copy: string): OwnerDrift {
	const paths = new Set([...checkoutFiles(root), ...treeFiles(copy)].filter(compared));
	const files: FileDrift[] = [];
	for (const path of [...paths].sort()) {
		const how = entryDrift(entryOf(join(root, path)), entryOf(join(copy, path)));
		if (how !== undefined) {
			files.push({ path, how });
		}
	}
	return { compared: "the published copy", files, switches: onlyInCheckout(root, fileText(join(copy, PLANT_LIMITS))) };
}

/**
 * The drift against HEAD: each compared path git names as changed against HEAD, and each untracked one; in a
 * repository with no commit yet every compared file of the checkout is one HEAD lacks.
 */
function againstHead(root: string): OwnerDrift {
	if (!hasCommit(root)) {
		const files = checkoutFiles(root)
			.filter(compared)
			.sort()
			.map((path): FileDrift => ({ path, how: "checkout" }));
		return { compared: "HEAD", files, switches: onlyInCheckout(root, undefined) };
	}
	const changed = headChanges(root).map(({ change, path }): FileDrift => {
		const how = change === "A" ? "checkout" : change === "D" ? "reference" : "differs";
		return { path, how };
	});
	const untracked = untrackedFiles(root).map((path): FileDrift => ({ path, how: "checkout" }));
	const files = [...changed, ...untracked]
		.filter(({ path }) => compared(path))
		.sort((a, b) => (a.path < b.path ? -1 : 1));
	return { compared: "HEAD", files, switches: onlyInCheckout(root, fileAtHead(root, PLANT_LIMITS)) };
}

/**
 * The modules the checkout's limits file switches on and the reference's text `reference` does not, in the order of
 * the modules; a file that is no regular file switches none on (`fileText`), and its path is named among the files.
 */
function onlyInCheckout(root: string, reference: string | undefined): readonly Module[] {
	const theirs = limitsOf(reference).modules;
	return [...limitsOf(fileText(join(root, PLANT_LIMITS))).modules].filter((module) => !theirs.has(module));
}

/**
 * The files and links of the tree at `folder`, each by its path relative to it; the copy holds no `.git` and no
 * `.limen` (R-055), so the walk takes the whole tree.
 */
function treeFiles(folder: string): readonly string[] {
	return readdirSync(folder, { recursive: true, withFileTypes: true })
		.filter((entry) => !entry.isDirectory())
		.map((entry) => relative(folder, join(entry.parentPath, entry.name)));
}

/** What lies at a path, as the report compares it: a regular file's bytes, a link's target, or another kind. */
type Entry =
	| { readonly kind: "file"; readonly bytes: Buffer }
	| { readonly kind: "link"; readonly target: string }
	| { readonly kind: "other" };

/** What lies at `path`, never through a link; undefined when nothing is there (`missingPath`). */
function entryOf(path: string): Entry | undefined {
	try {
		const info = lstatSync(path);
		if (info.isSymbolicLink()) {
			return { kind: "link", target: readlinkSync(path) };
		}
		return info.isFile() ? { kind: "file", bytes: readFileSync(path) } : { kind: "other" };
	} catch (error) {
		if (missingPath(error)) {
			return undefined;
		}
		throw error;
	}
}

/** The text of the regular file at `path`; undefined for nothing there or another kind of file (`entryOf`). */
function fileText(path: string): string | undefined {
	const entry = entryOf(path);
	return entry?.kind === "file" ? entry.bytes.toString("utf8") : undefined;
}

/** How the checkout's entry `mine` differs from the reference's `theirs`; undefined when it does not. */
function entryDrift(mine: Entry | undefined, theirs: Entry | undefined): FileDrift["how"] | undefined {
	if (mine === undefined || theirs === undefined) {
		return mine === theirs ? undefined : mine === undefined ? "reference" : "checkout";
	}
	if (mine.kind === "file" && theirs.kind === "file") {
		return mine.bytes.equals(theirs.bytes) ? undefined : "differs";
	}
	if (mine.kind === "link" && theirs.kind === "link") {
		return mine.target === theirs.target ? undefined : "differs";
	}
	return mine.kind === theirs.kind ? undefined : "differs";
}

/**
 * The report's lines: one per path and one per module, each naming what the checkout was compared with, and none when
 * nothing differs; or the one line that nothing was compared. A path is shown escaped (`shownField`), since a job can
 * name a file of the checkout, so no name adds a line to the report.
 */
export function driftLines(drift: OwnerDrift): string[] {
	if (drift.compared === "nothing") {
		return [
			`owner files: not compared, since ${drift.root} is no Git repository, so it has no published main and no HEAD`,
		];
	}
	const from = `differs from ${drift.compared}`;
	const whose = { differs: "", checkout: ", which only the checkout holds", reference: ", which the checkout lacks" };
	return [
		...drift.files.map(({ path, how }) => `${from}: ${shownField(path)}${whose[how]}`),
		...drift.switches.map((module) => `${from}: module ${module} is on only in the checkout`),
	];
}
