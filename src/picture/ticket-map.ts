// The Picture module's checks of tickets against its map (A-048, R-061 Decision 2), which the core loads through its one
// seam, src/spec/map-check.ts, only while the picture module is on: the places the land check accepts in a changed
// ticket's `touches:`; the error for each place the map lacks; the same places for `limen ticket new --touches`; and the
// map's sources that name a ticket's folder (R-167, A-045, A-072). Such a source lies in a ticket folder of a lane,
// `spec/features/<lane>/[<month>/]FNNN-slug`, whatever path follows; a path elsewhere that holds a ticket's number is
// none, so it is neither rewritten nor checked. One whose folder HEAD holds under the same name in another lane, the
// rest of its path too, is `map.source-moved`: every Limen commit that changes a ticket folder and `limen spec fix`
// rewrite it to that folder, and until then `limen ticket check` and land refuse it. One whose folder name HEAD holds
// in no lane, or whose rewritten path HEAD lacks, is `map.source-gone`: a person edits it, since no command knows where
// it should point (T-37); a renumbered ticket's old sources are such ones (R-167 → Out of scope). `limen migrate`
// rewrites the root node's older kind through the same seam, the module on or off (R-260 Decision 1). The map is a
// gitignored dataset, so no commit carries a rewrite: each changed file is written whole, and one with no change is not
// written.
import { existsSync, statSync } from "node:fs";
import { basename, join } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { refused } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { treeFiles } from "../project/git.ts";
import { MAP_FOLDER, type MapPlaces, type SourceProblem } from "../spec/map-check.ts";
import { LANES, type TicketFolder, ticketFolderOf } from "../spec/tickets.ts";
import { readDataset } from "./dataset.ts";
import { parseFrontmatter } from "./frontmatter.ts";
import { readPicture } from "./picture-build.ts";
import { fileSources, OLDER_PROJECT_KIND, type PictureFile, PROJECT_KIND } from "./picture-model.ts";

export { checkTickets } from "./picture-model.ts";

/** The depths of a ticket folder's path: `spec/features/<lane>/FNNN-slug`, one deeper below a month in done/ and dropped/. */
const FOLDER_DEPTHS = [4, 5] as const;
/** A character that may stand on either side of a source in its line: a blank, a quote, a bracket or a comma. */
const BOUND = /[\s"'[\],]/;
/** The fix of a source that names a ticket folder HEAD holds nowhere, which only a person makes. */
const EDIT = "edit or remove the source in the map";

/**
 * What HEAD of a repository holds below spec/features/: each path of a file or a folder, and the ticket folders of the
 * lanes by their name, in the lanes' order, so a name two lanes hold, a duplicate, gives the reader's first.
 */
type HeadTickets = { readonly paths: ReadonlySet<string>; readonly folders: ReadonlyMap<string, readonly string[]> };

/**
 * What a source that names a ticket's folder is at HEAD: at the folder HEAD holds (`current`); at an old folder of the
 * ticket, whose folder HEAD holds under the same name at `folder`, the source rewritten to `to` (`moved`); or at a
 * folder HEAD holds nowhere, or its rewritten path HEAD lacks, `why` saying which (`gone`).
 */
type SourceAt =
	| { readonly kind: "current" }
	| { readonly kind: "moved"; readonly name: string; readonly folder: string; readonly to: string }
	| { readonly kind: "gone"; readonly why: string };

/** A source of a map file, by its line, that names a ticket folder HEAD does not hold there. */
type Found = {
	readonly line: number;
	readonly path: string;
	readonly at: Exclude<SourceAt, { readonly kind: "current" }>;
};

/**
 * The places the changed tickets of a branch may touch: the map's modules and its root, from the map of the project at
 * `root`; with no map, none and a note that says so.
 */
export async function mapPlaces(root: string): Promise<MapPlaces> {
	const map = join(root, MAP_FOLDER);
	if (!existsSync(map)) {
		return { lines: [`land: no picture map at ${map}; touches place ids not checked`], places: undefined };
	}
	const model = await readPicture(map);
	const places = new Set([
		...model.nodes.filter((node) => node.kind === "module").map((node) => node.id),
		...(model.project.rootId ? [model.project.rootId] : []),
	]);
	return { lines: [], places };
}

/**
 * The map places `touches` names exist: the modules and the root of the map the strict check and the land read. It
 * runs in `limen ticket new`'s validate (src/spec/ticket-folders.ts), so each failure is a typed refusal (T-38, R-232):
 * a map with an error diagnostic, PICTURE_INVALID, as the strict build names it, with that build in `next`; a place the
 * map lacks, TICKET_CHECK_FAILED, as the ticket check names it, with no `next`, since only new words mend it.
 */
export async function checkTouches(root: string, project: string, touches: readonly string[]): Promise<void> {
	const local = join(root, MAP_FOLDER);
	const dir = existsSync(local) ? local : join(project, MAP_FOLDER);
	const map = await readPicture(dir);
	if (map.diagnostics.some((item) => item.level === "error")) {
		const build = limenCommand("picture build", { flags: ["--dir", dir, "--strict"] });
		throw refused("PICTURE_INVALID", `the map at ${dir} has errors; run ${build} to see them`, build);
	}
	// The same places the strict check and the land gate accept: modules and the root.
	const places = new Set(map.nodes.filter((node) => node.kind === "module").map((node) => node.id));
	if (map.project.rootId) {
		places.add(map.project.rootId);
	}
	const unknown = touches.find((id) => !places.has(id));
	if (unknown) {
		throw refused(
			"TICKET_CHECK_FAILED",
			`unknown map place id "${unknown}"; choose the id: of a module or project file in ${dir}/nodes/`,
		);
	}
}

/**
 * Rewrites each source of the map of the project at `root` that a move left at a ticket's old folder to the folder
 * HEAD holds, the rest of its path kept (R-167 Change 1): each map file with such a source is written whole through a
 * temporary file and a rename, and a file with none is not written. It returns `map: <file>:<line>: <old> → <new>`
 * for each, in the order of the files and their lines; none with no map.
 */
export async function rewriteSources(root: string): Promise<readonly string[]> {
	const lines: string[] = [];
	for (const { file, found, text } of await mapFindings(root)) {
		const moved = found.flatMap(({ line, path, at }) => (at.kind === "moved" ? [{ line, path, to: at.to }] : []));
		if (moved.length === 0) {
			continue;
		}
		await atomicWrite(join(root, MAP_FOLDER, file), text);
		lines.push(...moved.map(({ line, path, to }) => `map: ${MAP_FOLDER}/${file}:${line}: ${path} → ${to}`));
	}
	return lines;
}

/**
 * Rewrites each graph file of the map of the project at `root` whose kind is the root node's older kind
 * (`OLDER_PROJECT_KIND`) to `project`, its `kind` line alone, unless `dryRun` (R-260 Decision 1): `limen migrate`'s map
 * step, whose validate runs it with `dryRun` and whose apply runs it again, as it runs the job steps. A changed file is
 * written whole through a temporary file and a rename, as `rewriteSources` writes one. It returns `map: <file>:<line>:
 * rewrote kind <older> to project`, with `dryRun` `would rewrite`, for each, in the order of the files; none with no
 * map folder, so a second run finds nothing to rewrite.
 */
export async function rewriteOlderKinds(root: string, dryRun: boolean): Promise<readonly string[]> {
	const map = join(root, MAP_FOLDER);
	if (statSync(map, { throwIfNoEntry: false })?.isDirectory() !== true) {
		return [];
	}
	const lines: string[] = [];
	for (const file of (await readDataset(map)).files) {
		const front = parseFrontmatter(file.text);
		const line = front.lines.kind;
		if (front.data.kind !== OLDER_PROJECT_KIND || line === undefined) {
			continue;
		}
		if (!dryRun) {
			await atomicWrite(join(map, file.source), withKindLine(file.text, line));
		}
		const done = dryRun ? "would rewrite" : "rewrote";
		lines.push(`map: ${MAP_FOLDER}/${file.source}:${line}: ${done} kind ${OLDER_PROJECT_KIND} to ${PROJECT_KIND}`);
	}
	return lines;
}

/**
 * `text` with its line `line`, counted from 1 over every line ending as the front matter's reader counts it, as the
 * `kind` line of the root node, each line ending kept.
 */
function withKindLine(text: string, line: number): string {
	const parts = text.split(/(\r\n?|\n)/);
	parts[2 * (line - 1)] = `kind: ${PROJECT_KIND}`;
	return parts.join("");
}

/**
 * Each source of the map of the project at `root` that names a ticket's folder HEAD holds elsewhere or nowhere, with
 * its error line `error <file>:<line>: <code>: "<source>"; <what HEAD holds>; fix: <fix>` (R-167 Change 3): a moved one
 * has `limen spec fix` as its fix, which rewrites it, and a gone one the edit of the source; none with no map.
 */
export async function sourceProblems(root: string): Promise<readonly SourceProblem[]> {
	return (await mapFindings(root)).flatMap(({ file, found }) =>
		found.map(({ line, path, at }): SourceProblem => {
			const where = `error ${MAP_FOLDER}/${file}:${line}`;
			return at.kind === "moved"
				? {
						code: "map.source-moved",
						line: `${where}: map.source-moved: "${path}"; ${at.name} is at ${at.folder}; fix: limen spec fix`,
					}
				: { code: "map.source-gone", line: `${where}: map.source-gone: "${path}"; ${at.why}; fix: ${EDIT}` };
		}),
	);
}

/**
 * Each file of the map of the project at `root`, by its path in the map, with its sources that name a ticket folder
 * HEAD does not hold there and its text with each moved one rewritten; none with no map. A moved source whose line
 * does not hold its path as written, between blanks, quotes, brackets or commas, is no source a rewrite can reach, so
 * it is a gone one, which a person edits: the check names nothing that `limen spec fix` leaves as it is.
 */
async function mapFindings(
	root: string,
): Promise<{ readonly file: string; readonly found: readonly Found[]; readonly text: string }[]> {
	const dir = join(root, MAP_FOLDER);
	if (!existsSync(dir)) {
		return [];
	}
	const head = headTickets(root);
	const { files } = await readDataset(dir);
	return files.map((file) => fileFindings(file, head));
}

/** The findings of the map file `file` against `head`, as `mapFindings` gives them. */
function fileFindings(
	file: PictureFile,
	head: HeadTickets,
): { readonly file: string; readonly found: readonly Found[]; readonly text: string } {
	const lines = file.text.split("\n");
	const found: Found[] = [];
	for (const { path, line } of fileSources(file.text)) {
		const at = sourceAt(path, head);
		if (at === undefined || at.kind === "current") {
			continue;
		}
		const rewritten = at.kind === "moved" ? replacedPath(lines[line - 1] ?? "", path, at.to) : undefined;
		if (at.kind === "moved" && rewritten === undefined) {
			const why = `${at.name} is at ${at.folder}, but line ${line} does not hold the path as written, so no command rewrites it`;
			found.push({ line, path, at: { kind: "gone", why } });
			continue;
		}
		if (rewritten !== undefined) {
			lines[line - 1] = rewritten;
		}
		found.push({ line, path, at });
	}
	return { file: file.source, found, text: lines.join("\n") };
}

/** What the source `path` is at `head`; undefined for a path that lies in no ticket folder of a lane. */
function sourceAt(path: string, head: HeadTickets): SourceAt | undefined {
	const named = namedFolder(path);
	if (named === undefined) {
		return undefined;
	}
	const name = basename(named.folder);
	const held = head.folders.get(name) ?? [];
	if (held.includes(named.folder)) {
		return { kind: "current" };
	}
	const [folder] = held;
	if (folder === undefined) {
		return { kind: "gone", why: `HEAD holds no ticket folder ${name}` };
	}
	const to = `${folder}${named.rest}`;
	return head.paths.has(to.replace(/\/+$/, ""))
		? { kind: "moved", name, folder, to }
		: { kind: "gone", why: `${name} is at ${folder}, and HEAD holds no ${to}` };
}

/** The ticket folder of a lane that the source `path` lies in, and the rest of the path after it; none for another. */
function namedFolder(path: string): { readonly folder: string; readonly rest: string } | undefined {
	const parts = path.split("/");
	for (const depth of FOLDER_DEPTHS) {
		const folder = parts.slice(0, depth).join("/");
		if (parts.length >= depth && ticketFolderOf(`${folder}/ticket.md`) !== undefined) {
			return { folder, rest: path.slice(folder.length) };
		}
	}
	return undefined;
}

/** What HEAD of the repository at `root` holds below spec/features/ (`HeadTickets`). */
function headTickets(root: string): HeadTickets {
	const paths = new Set<string>();
	const found: TicketFolder[] = [];
	for (const { path } of treeFiles(root, "HEAD", "spec/features")) {
		for (let at = path.indexOf("/"); at >= 0; at = path.indexOf("/", at + 1)) {
			paths.add(path.slice(0, at));
		}
		paths.add(path);
		const folder = ticketFolderOf(path);
		if (folder !== undefined) {
			found.push(folder);
		}
	}
	const folders = new Map<string, string[]>();
	for (const folder of found.toSorted((a, b) => LANES.indexOf(a.lane) - LANES.indexOf(b.lane))) {
		const name = basename(folder.path);
		folders.set(name, [...(folders.get(name) ?? []), folder.path]);
	}
	return { paths, folders };
}

/**
 * The line `line` with the first `path` on it that stands between two `BOUND`s, or a bound and an end of the line,
 * written as `to`; undefined when none does.
 */
function replacedPath(line: string, path: string, to: string): string | undefined {
	for (let at = line.indexOf(path); at >= 0; at = line.indexOf(path, at + 1)) {
		const before = line[at - 1] ?? " ";
		const after = line[at + path.length] ?? " ";
		if (BOUND.test(before) && BOUND.test(after)) {
			return `${line.slice(0, at)}${to}${line.slice(at + path.length)}`;
		}
	}
	return undefined;
}
