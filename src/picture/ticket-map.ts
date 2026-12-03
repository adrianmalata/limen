// The Picture module's check of tickets against its map (A-048, R-061 Decision 2), which the core loads through its one
// seam, src/spec/map-check.ts, only while the picture module is on: the places the land check accepts in a changed
// ticket's `touches:`, with a warning for each source of the map that names the ticket but is gone at its branch; the
// error for each place the map lacks; and the same places for `limen ticket new --touches`.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import type { MapPlaces } from "../spec/map-check.ts";
import { TICKET_PATH } from "../spec/ticket-check.ts";
import { TICKET_FORM } from "../spec/ticket-number.ts";
import { readPicture } from "./picture-build.ts";

export { checkTickets } from "./picture-model.ts";

/** A source path of the map that names a ticket's folder: the ticket's number in it. */
const SOURCE_TICKET = new RegExp(`/(${TICKET_FORM})-`);

/**
 * The places the changed `tickets` of `branch` may touch: the map's modules and its plant, from the map of the project
 * at `root`; with no map, none and a note that says so. A source of the map that names a changed ticket's number but
 * does not exist at the branch is a warning that names the ticket it moved to.
 */
export async function mapPlaces(
	repository: string,
	root: string,
	branch: string,
	tickets: readonly string[],
): Promise<MapPlaces> {
	const map = `${root}/.limen/picture`;
	if (!existsSync(map)) {
		return { lines: [`land: no picture map at ${map}; touches place ids not checked`], places: undefined };
	}
	const model = await readPicture(map);
	const places = new Set([
		...model.nodes.filter((node) => node.kind === "module").map((node) => node.id),
		...(model.project.rootId ? [model.project.rootId] : []),
	]);
	const lines: string[] = [];
	const codes = new Map(tickets.map((path) => [TICKET_PATH.exec(path)?.[1] ?? "", path]));
	for (const record of [...model.nodes, ...model.edges, ...model.features, ...model.journeys]) {
		for (const source of record.sources) {
			const current = codes.get(SOURCE_TICKET.exec(source)?.[1] ?? "");
			if (current && !gitOk(repository, ["cat-file", "-e", `${branch}:${source.replace(/\/$/, "")}`])) {
				const at =
					(await readFile(join(map, record.source), "utf8")).split("\n").findIndex((line) => line.includes(source)) + 1;
				lines.push(
					`warn ${map}/${record.source}:${at || 1}: source "${source}" does not exist at ${branch}; fix: change it to ${current}`,
				);
			}
		}
	}
	return { lines, places };
}

/** The map places `touches` names exist: the modules and the plant of the map the strict check and the land read. */
export async function checkTouches(root: string, project: string, touches: readonly string[]): Promise<void> {
	const local = join(root, ".limen", "picture");
	const dir = existsSync(local) ? local : join(project, ".limen", "picture");
	const map = await readPicture(dir);
	if (map.diagnostics.some((item) => item.level === "error")) {
		throw new Error(`the map at ${dir} has errors; run limen picture build --dir ${dir} --strict to see them`);
	}
	// The same places the strict check and the land gate accept: modules and the plant.
	const places = new Set(map.nodes.filter((node) => node.kind === "module").map((node) => node.id));
	if (map.project.rootId) {
		places.add(map.project.rootId);
	}
	const unknown = touches.find((id) => !places.has(id));
	if (unknown) {
		throw new Error(`unknown map place id "${unknown}"; choose the id: of a module or plant file in ${dir}/nodes/`);
	}
}

function gitOk(cwd: string, args: readonly string[]): boolean {
	return spawnSync("git", args, { cwd, stdio: "ignore" }).status === 0;
}
