// The one seam between the core's ticket checks and the Picture module (A-048, R-061 Decision 2). `touches:` is checked
// against the map's places only while the picture module is on in the project: then this file's one import call loads
// the module's check (src/picture/ticket-map.ts), and land, `limen ticket check` and `limen ticket new --touches` refuse
// a place the map lacks as before. While the module is off the core checks only the syntax of `touches:`
// (src/spec/tickets.ts) and never reads `.limen/picture`. No other core file imports src/picture/
// (test/spec/imports.test.ts). The call is no step of a job's end, so a job runs one version of the code (gate 2 §7 D3).
import { moduleOn } from "../project/modules.ts";
import type { Diagnostic, TicketRecord } from "./tickets.ts";

/** What the land check reads of the map: its lines about the map, and the places tickets may touch, none without a map. */
export type MapPlaces = { readonly lines: readonly string[]; readonly places: ReadonlySet<string> | undefined };

/** What the Picture module checks of tickets against its map. */
export type MapCheck = {
	/**
	 * The places the changed `tickets` of `branch` in `repository` may touch, from the map of the project at `root`, and
	 * the land check's lines about it: a note when there is no map, a warning for each source of the map that names a
	 * changed ticket's number but is gone at the branch.
	 */
	readonly mapPlaces: (
		repository: string,
		root: string,
		branch: string,
		tickets: readonly string[],
	) => Promise<MapPlaces>;
	/**
	 * Each place of a ticket's `touches:` that `places` lacks, as an error at its list item, and each active ticket that
	 * names no place, as a warning (R-080 Decision 5).
	 */
	readonly checkTickets: (tickets: readonly TicketRecord[], places: ReadonlySet<string>) => Diagnostic[];
	/** Refuses the `touches` of `limen ticket new` that name a place the map of the checkout or the project lacks. */
	readonly checkTouches: (root: string, project: string, touches: readonly string[]) => Promise<void>;
};

/** The Picture module's map check while the picture module is on in the project at `root`; undefined while it is off. */
export async function pictureMapCheck(root: string): Promise<MapCheck | undefined> {
	if (!moduleOn(root, "picture")) {
		return undefined;
	}
	const check: MapCheck = await import("../picture/ticket-map.ts");
	return check;
}
