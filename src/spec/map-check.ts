// The one seam between the core's ticket checks and the Picture module (A-048, R-061 Decision 2). `touches:` is checked
// against the map's places only while the picture module is on in the project: then this file's one import call loads
// the module's check (src/picture/ticket-map.ts), and land, `limen ticket check` and `limen ticket new --touches` refuse
// a place the map lacks as before. The map's sources that name a ticket's folder come through it too (R-167): every
// Limen commit that changes a ticket folder, and `limen spec fix`, rewrite each one at the ticket's old folder to the
// folder HEAD holds (`rewriteMapSources`), and land and `limen ticket check` refuse each one HEAD holds elsewhere or
// nowhere (`mapSourceProblems`), so "fixed" and "passes land" are one check (A-072). While the module is off the core
// checks only the syntax of `touches:` (src/spec/tickets.ts) and reads no file of `.limen/picture`, but for `limen
// migrate`'s rewrite of the root node's older kind (`rewriteMapKinds`, R-260 Decision 1). No other core file imports
// src/picture/ (test/structure.test.ts). The call is no step of a job's end, so a job runs one version of the code
// (gate 2 §7 D3).
import { existsSync } from "node:fs";
import { join } from "node:path";
import { hasCommit, isGitRepository } from "../project/git.ts";
import { moduleOn } from "../project/modules.ts";
import type { Diagnostic, TicketRecord } from "./tickets.ts";

/** The map of a project, from its root. */
export const MAP_FOLDER = ".limen/picture";

/** What the land check reads of the map: its lines about the map, and the places tickets may touch, none without a map. */
export type MapPlaces = { readonly lines: readonly string[]; readonly places: ReadonlySet<string> | undefined };

/**
 * A source of the map that names a ticket's folder HEAD holds elsewhere (`map.source-moved`, which `limen spec fix`
 * rewrites) or nowhere (`map.source-gone`, which a person edits), with its print-ready error line.
 */
export type SourceProblem = { readonly code: "map.source-moved" | "map.source-gone"; readonly line: string };

/** What the Picture module checks of tickets against its map. */
export type MapCheck = {
	/** The places the changed tickets of a branch may touch, from the map of the project at `root`, and a note with none. */
	readonly mapPlaces: (root: string) => Promise<MapPlaces>;
	/**
	 * Each place of a ticket's `touches:` that `places` lacks, as an error at its list item, and each active ticket that
	 * names no place, as a warning (R-080 Decision 5).
	 */
	readonly checkTickets: (tickets: readonly TicketRecord[], places: ReadonlySet<string>) => Diagnostic[];
	/** Refuses the `touches` of `limen ticket new` that name a place the map of the checkout or the project lacks. */
	readonly checkTouches: (root: string, project: string, touches: readonly string[]) => Promise<void>;
	/** Rewrites each source of the map of `root` at a ticket's old folder to the one HEAD holds; a line for each. */
	readonly rewriteSources: (root: string) => Promise<readonly string[]>;
	/** Each source of the map of `root` that names a ticket's folder HEAD holds elsewhere or nowhere. */
	readonly sourceProblems: (root: string) => Promise<readonly SourceProblem[]>;
	/** Rewrites the root node's older kind in the map of `root`, unless `dryRun`; a line for each file. */
	readonly rewriteOlderKinds: (root: string, dryRun: boolean) => Promise<readonly string[]>;
};

/** The Picture module's map check while the picture module is on in the project at `root`; undefined while it is off. */
export async function pictureMapCheck(root: string): Promise<MapCheck | undefined> {
	return moduleOn(root, "picture") ? pictureModule() : undefined;
}

/** The Picture module's map check, by this file's one import call of it. */
async function pictureModule(): Promise<MapCheck> {
	const check: MapCheck = await import("../picture/ticket-map.ts");
	return check;
}

/**
 * The lines of `limen migrate`'s map step in the project at `root` (R-260 Decision 1): each file of its map whose root
 * node holds the kind an older Limen wrote, rewritten unless `dryRun`; none with no map folder. It loads the Picture
 * module with the module off too, since the map is the project's own data, which the migration rewrites once, and the
 * owner switches a module on after the migration names it in use (R-044 Change 8).
 */
export async function rewriteMapKinds(root: string, dryRun: boolean): Promise<readonly string[]> {
	return existsSync(join(root, MAP_FOLDER)) ? (await pictureModule()).rewriteOlderKinds(root, dryRun) : [];
}

/**
 * The line of each source of the map of the project at `root` that a move left at a ticket's old folder, rewritten to
 * the folder HEAD holds (R-167 Change 1); none while the module is off (`sourcesCheck`). A command that moves or commits
 * a ticket's folder gives it to its commit (`HeadCommit.mapSources`, src/spec/lanes.ts), whose module a job's end
 * imports, so that module never imports this seam (gate 2 §7 D3).
 */
export async function rewriteMapSources(root: string): Promise<readonly string[]> {
	return (await sourcesCheck(root))?.rewriteSources(root) ?? [];
}

/** Each source of the map of the project at `root` that names a ticket's folder HEAD holds elsewhere or nowhere. */
export async function mapSourceProblems(root: string): Promise<readonly SourceProblem[]> {
	return (await sourcesCheck(root))?.sourceProblems(root) ?? [];
}

/**
 * The map check of the sources of the project at `root`: undefined with no map folder there, or in a root with no Git
 * or no commit, which has no HEAD whose ticket folders a source is read against, before the limits file says whether
 * the module is on, so a commit or a check where no map is reads no limits file for one; else `pictureMapCheck`'s.
 */
async function sourcesCheck(root: string): Promise<MapCheck | undefined> {
	if (!existsSync(join(root, MAP_FOLDER)) || !isGitRepository(root) || !hasCommit(root)) {
		return undefined;
	}
	return pictureMapCheck(root);
}
