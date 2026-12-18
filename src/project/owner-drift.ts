// The report of a project's owner files that its checkout holds and its readers do not take (R-137 Change 4, step 5.1):
// each owner file (src/project/owner-files.ts) and the board, `spec/build.md`, whose text in the checkout's worktree
// differs from the published copy, which every reader of prompts and settings takes (A-011 (a), T-03), and each module
// switch on only in the checkout. While a project has no copy, before step 5.1's install makes it, it compares with
// the checkout's HEAD, which the last hand push publishes (R-137 Decision 5). Beside it, the owner settings those
// readers lack or no longer read (R-062 Change 5, step 6.1): a limits file with no valid `maxJobs`, which makes every
// job start refuse (T-03, A-014), the test cap that only the vision's old sentence names, which land no longer reads
// (T-11), a limits file with no valid `gateCommand`, which leaves every criteria run's gate not run (R-159), a routes
// file that is missing or lacks the coordinator's, the worker's or the reviewer's route (R-152 Change 8), and a routes
// file that still holds the route of the spec role R-165 cut, which no start reads (R-165 Change 4).
// `limen migrate` prints them, so the owner commits, lands or sets each through the owner channel's
// land-owner; it reads the files as data, takes no setting from them, and writes nothing (D-182 (2), (3)).
import { lstatSync, readdirSync, readFileSync, readlinkSync } from "node:fs";
import { join, relative } from "node:path";
import { shownField } from "../boundary.ts";
import { GATE_ID } from "../spec/acceptance.ts";
import { missingPath } from "../system-error.ts";
import { checkoutFiles, fileAtHead, hasCommit, headChanges, isGitRepository, untrackedFiles } from "./git.ts";
import { GATE_EXAMPLE, GATE_EXPECTED, limitsOf, PROJECT_LIMITS } from "./limits.ts";
import type { Module } from "./modules.ts";
import { isOwnerPath } from "./owner-files.ts";
import { missingCopy, promptRoot } from "./published-copy.ts";
import { cutRouteLines, missingRouteLines, PROJECT_ROUTES } from "./routes.ts";

/** The board, which the report compares beside the owner files, since the coordinator's digest reads it (R-133). */
const BOARD = "spec/build.md";
/** The project's vision, whose sentence capped `test/` before R-062. */
const VISION = "spec/vision.md";
/**
 * The vision's sentence that capped `test/` before R-062. Only this report reads it, to name the `testLineCap` the
 * owner sets in its place; no reader takes a setting from the vision (T-11).
 */
const OLD_CAP = /`test\/` holds at most ([\d,]+) lines/;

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
	const switches = onlyInCheckout(root, fileText(join(copy, PROJECT_LIMITS)));
	return { compared: "the published copy", files, switches };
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
	return { compared: "HEAD", files, switches: onlyInCheckout(root, fileAtHead(root, PROJECT_LIMITS)) };
}

/**
 * The modules the checkout's limits file switches on and the reference's text `reference` does not, in the order of
 * the modules; a file that is no regular file switches none on (`fileText`), and its path is named among the files.
 */
function onlyInCheckout(root: string, reference: string | undefined): readonly Module[] {
	const theirs = limitsOf(reference).modules;
	return [...limitsOf(fileText(join(root, PROJECT_LIMITS))).modules].filter((module) => !theirs.has(module));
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
 * The report's lines of the owner settings that the readers of the project at `root` lack or no longer read (R-062
 * Change 5): one when the limits file sets no valid `maxJobs`, one when the vision holds the old cap sentence, with
 * the number it names and the `testLineCap` to set, one when the limits file sets no valid `gateCommand`, which no
 * init asks for (R-159 Decision 1, step 6.1), and the routes file's (`missingRouteLines`, R-152 Change 8;
 * `cutRouteLines`, R-165 Change 4); none when nothing of these holds. It reads the published copy's files, or
 * HEAD's while the project has no copy, as the owner-file report compares; nothing in a root that is no Git repository
 * or has neither, since no reader takes its settings from a checkout.
 */
export function settingLines(root: string): string[] {
	const reference = settingsReference(root);
	if (reference === undefined) {
		return [];
	}
	const { whose, text } = reference;
	const lines: string[] = [];
	const { limits } = limitsOf(text(PROJECT_LIMITS));
	if (limits.maxJobs === undefined) {
		lines.push(
			`maxJobs: ${whose} ${PROJECT_LIMITS} sets no valid maxJobs, so every job start refuses until the owner sets` +
				" maxJobs, an integer of at least 1, there through the owner channel's land-owner",
		);
	}
	const cap = OLD_CAP.exec(text(VISION) ?? "")?.[1];
	if (cap !== undefined) {
		const setting = `"testLineCap": {"lines": ${cap.replaceAll(",", "")}, "path": "test"}`;
		lines.push(
			`testLineCap: ${whose} ${VISION} caps test/ at ${cap} lines in a sentence Limen no longer reads;` +
				` the owner sets ${setting} in ${PROJECT_LIMITS} through the owner channel's land-owner`,
		);
	}
	if (limits.gateCommand === undefined) {
		lines.push(
			`gateCommand: ${whose} ${PROJECT_LIMITS} sets no valid gateCommand, so every criteria run records ${GATE_ID}` +
				` not run until the owner sets gateCommand, ${GATE_EXPECTED}, such as ${GATE_EXAMPLE},` +
				" there through the owner channel's land-owner",
		);
	}
	const routes = text(PROJECT_ROUTES);
	return [...lines, ...missingRouteLines(whose, routes), ...cutRouteLines(routes)];
}

/**
 * Where the readers of the project at `root` take its settings from: the published copy, or HEAD while it has no copy;
 * its name in a line and the text of a regular file there. None in a root that is no Git repository, or that has no
 * copy and no commit.
 */
function settingsReference(
	root: string,
): { readonly whose: string; readonly text: (path: string) => string | undefined } | undefined {
	if (!isGitRepository(root)) {
		return undefined;
	}
	if (missingCopy(root) === undefined) {
		const copy = promptRoot(root);
		return { whose: "the published copy's", text: (path) => fileText(join(copy, path)) };
	}
	return hasCommit(root) ? { whose: "HEAD's", text: (path) => fileAtHead(root, path) } : undefined;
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
