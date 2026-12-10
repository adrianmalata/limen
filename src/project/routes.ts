import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	at,
	type BadData,
	checkValue,
	duration,
	matching,
	object,
	parseJson,
	refusedValue,
	type Validator,
} from "../boundary.ts";
import { environmentError, LimenError } from "../outcome.ts";
import { ownerRequest } from "../owner/request.ts";
import { hasCode } from "../system-error.ts";
import { promptRoot } from "./published-copy.ts";

// A job's route, the provider, the model and the reasoning level its engine runs with, and its time limit, are the
// owner's settings (A-030, A-059, T-03): this module reads them from the routes file of the project's published copy,
// an owner file that only the owner channel changes, so no job and no coordinator chooses its own route (z. 16). No
// flag and no environment variable sets one, and nothing stands in for a route the file lacks. Every start reads only
// its own role's entry, at the start, so a published change reaches the next start and never a running job; a
// continuation runs on its parent's recorded route (src/job/continuation.ts), and a group's job on its team's, which
// `--team` gave at group start (R-152 Decision 3). The file is read through the boundary module (T-27 (2)).
export const PLANT_ROUTES = ".agents/limen/routes.json";

/**
 * The keys of the routes file: the owner-facing coordinator, which is no job, and each job role that starts outside a
 * group (R-152 Decision 2). A group's team and its members take their team's route, so no key names a group role.
 */
export const ROUTE_ROLES = ["coordinator", "worker", "reviewer", "researcher", "judge", "quality"] as const;
/**
 * The key of a role that R-165 cut, the keeper's: no start reads it, so `ignoredRoutes` names it to the coordinator as
 * any unknown key, and `limen migrate` names it for the owner channel's removal (`cutRouteLines`).
 */
const CUT_ROUTE = "keeper";
type RouteRole = (typeof ROUTE_ROLES)[number];
/** A job role that the routes file gives a route. */
type JobRouteRole = Exclude<RouteRole, "coordinator">;

/** The route of a role: its provider, its model and its reasoning level, each one word, as Pi takes them. */
export type RoleRoute = { readonly provider: string; readonly model: string; readonly thinking: string };
/** A job role's route and its time limit in milliseconds, the `--timeout` form in the file. */
export type JobRoute = RoleRoute & { readonly timeout: number };

/** The fields of the coordinator's entry, and of a job role's, in the order the file names them. */
const COORDINATOR_FIELDS = ["provider", "model", "thinking"] as const;
const JOB_FIELDS = [...COORDINATOR_FIELDS, "timeout"] as const;
/** A route field's value: one word, as Pi takes a provider, a model id or a reasoning level. */
const WORD = matching(/^\S+$/, "one word");

/** `items` as a sentence names them, the last joined by `word`: "a, b or c", "a, b and c". */
function joined(items: readonly string[], word: "or" | "and"): string {
	return items.length > 1 ? `${items.slice(0, -1).join(", ")} ${word} ${items.at(-1)}` : items.join("");
}

/** "a, b or c". */
function listed(items: readonly string[]): string {
	return joined(items, "or");
}

/** "a, b and c". */
function together(items: readonly string[]): string {
	return joined(items, "and");
}

/** The fields of the entry of `role`. */
function fieldsOf(role: RouteRole): readonly string[] {
	return role === "coordinator" ? COORDINATOR_FIELDS : JOB_FIELDS;
}

/** The job role of the file that a job of `role` takes its route from; undefined for a role the file has no key of. */
function routeRole(role: string): JobRouteRole | undefined {
	return ROUTE_ROLES.find((key): key is JobRouteRole => key !== "coordinator" && key === role);
}

/**
 * The path of the routes file of the project at `root` in its published copy (`promptRoot`): the one file every route
 * comes from, and the one the refusals name. With no copy it throws NO_PUBLISHED_COPY (exit code 4), as every reader of
 * an owner file does, since no reader falls back to the checkout (D-181 (3)).
 */
export function routesFile(root: string): string {
	return join(promptRoot(root), PLANT_ROUTES);
}

/**
 * The route and time limit of a job of `role` in the project at `root`, from its published copy's routes file. A file
 * that is missing or no JSON object, no entry of the role, or an entry whose field is missing or invalid refuses the
 * start with ROUTE_MISSING (exit code 4), naming the file, the role and the field and how the owner sets it; so does
 * a role the file has no key of, which only a group starts, and a file that cannot be read, named with the reason and
 * no role (`readRoutes`). An unknown key or field is ignored (`ignoredRoutes`).
 */
export function jobRoute(root: string, role: string): JobRoute {
	return routeIn(routesFile(root), role);
}

/**
 * The route and time limit of a job of `role` from the routes file of the published copy at `copy`, the stable path
 * of `copyRootOf`, refused as `jobRoute` refuses it: for the research account's scan, which cannot reach the
 * project's root (seat/research-account.ts, R-201).
 */
export function copyJobRoute(copy: string, role: string): JobRoute {
	return routeIn(join(copy, PLANT_ROUTES), role);
}

/** The route and time limit of a job of `role` in the routes file `file` of a published copy (`jobRoute`). */
function routeIn(file: string, role: string): JobRoute {
	const key = routeRole(role);
	if (key === undefined) {
		throw environmentError(
			"ROUTE_MISSING",
			`${file} holds no route for the role ${role}: only a group starts a job of that role, on its team's route`,
		);
	}
	const entry = roleEntry(file, readRoutes(file, "ROUTE_MISSING"), key);
	if (typeof entry === "string") {
		throw environmentError("ROUTE_MISSING", entry, routeRequest(key, undefined));
	}
	const timeout = checkValue(file, entry.get("timeout"), duration, { field: at(key, "timeout") });
	if (timeout instanceof LimenError) {
		throw environmentError("ROUTE_MISSING", gap(timeout.message, key, `${key}.timeout`), routeRequest(key, "timeout"));
	}
	return { ...roleRoute(file, entry, key, "ROUTE_MISSING"), timeout };
}

/**
 * The `next` of a ROUTE_MISSING whose step is the owner's change of the routes file (T-21 (1), R-068 Change 10): the
 * ready request for `field` of the entry of `role`, or for its whole entry. COORDINATOR_ROUTE, the start tool's, has
 * none, since no coordinator runs to ask.
 */
function routeRequest(role: RouteRole, field: string | undefined): string {
	const what = field === undefined ? `the ${role} entry (${together(fieldsOf(role))})` : `${role}.${field}`;
	return ownerRequest({
		need: `${what} set in ${PLANT_ROUTES}`,
		without: `no ${role} job of this project starts`,
		question: `Which route do you set for the ${role}: ${what}?`,
	});
}

/**
 * The owner-facing coordinator's route in the project at `root`, from its published copy's routes file, which its start
 * tool gives Pi (seat/coordinator.ts, R-152 Change 5): refused as a job's route is, with the code COORDINATOR_ROUTE
 * (exit code 4), the start tool's own.
 */
export function coordinatorRoute(root: string): RoleRoute {
	const file = routesFile(root);
	const entry = roleEntry(file, readRoutes(file, "COORDINATOR_ROUTE"), "coordinator");
	if (typeof entry === "string") {
		throw environmentError("COORDINATOR_ROUTE", entry);
	}
	return roleRoute(file, entry, "coordinator", "COORDINATOR_ROUTE");
}

/** The three route fields of the entry `entry` of `role` in `file`, each one word; a field that is not refuses. */
function roleRoute(
	file: string,
	entry: ReadonlyMap<string, unknown>,
	role: RouteRole,
	code: "ROUTE_MISSING" | "COORDINATOR_ROUTE",
): RoleRoute {
	const word = (field: (typeof COORDINATOR_FIELDS)[number]): string => {
		const value = checkValue(file, entry.get(field), WORD, { field: at(role, field) });
		if (value instanceof LimenError) {
			const next = code === "ROUTE_MISSING" ? routeRequest(role, field) : null;
			throw environmentError(code, gap(value.message, role, `${role}.${field}`), next);
		}
		return value;
	};
	return { provider: word("provider"), model: word("model"), thinking: word("thinking") };
}

/**
 * The text of the routes file `file`, the one read of it (T-25 (1)): undefined only when nothing is at its path
 * (ENOENT) or a folder of the path is a file (ENOTDIR), the one expected absence (T-01). Any other failure, such as a
 * folder at the path or no right to read it, refuses with `code`, naming the file, the reason and the way the owner
 * changes it, and no role or field, since such a file gives no role an entry; the limits file's read words it the same
 * way (src/project/limits.ts, R-152 Decision 9).
 */
function readRoutes(file: string, code: "ROUTE_MISSING" | "COORDINATOR_ROUTE"): string | undefined {
	try {
		return readFileSync(file, "utf8");
	} catch (error) {
		if (hasCode(error, "ENOENT") || hasCode(error, "ENOTDIR")) {
			return undefined;
		}
		const reason = error instanceof Error ? error.message : String(error);
		const request = ownerRequest({
			need: `${PLANT_ROUTES} readable in the published copy (${reason})`,
			without: "no job of this project starts",
			question: `Do you fix ${PLANT_ROUTES} through the owner channel?`,
		});
		throw environmentError(
			code,
			`${file} cannot be read: ${reason}; the owner changes it through the owner channel's land-owner`,
			code === "ROUTE_MISSING" ? request : null,
		);
	}
}

/**
 * The entry of `role` in the routes file `file` whose text is `text`, as its fields, or why there is none, the
 * refusal's message: no file, a text that is no JSON object, no entry of the role, or an entry that is no object.
 */
function roleEntry(file: string, text: string | undefined, role: RouteRole): ReadonlyMap<string, unknown> | string {
	if (text === undefined) {
		return gap(`${file} does not exist`, role, undefined);
	}
	const routes = parseJson(file, text, object());
	if (routes instanceof LimenError) {
		return gap(routes.message, role, undefined);
	}
	if (!routes.has(role)) {
		return gap(`${file} has no ${role} entry`, role, undefined);
	}
	const entry = checkValue(file, routes.get(role), object(), { field: role });
	return entry instanceof LimenError ? gap(entry.message, role, undefined) : entry;
}

/**
 * A refusal's message: why the file gives `role` no route, `why`, then that every start of the role refuses until the
 * owner sets the field `field`, or the whole entry, through the owner channel's land-owner (T-03, D-182 (3)).
 */
function gap(why: string, role: RouteRole, field: string | undefined): string {
	const what = field ?? `${role}'s ${together(fieldsOf(role))}`;
	return `${why}; every ${role} start refuses until the owner sets ${what} in that file through the owner channel's land-owner`;
}

/**
 * The entries of the routes file of the project at `root` that no start reads, each as the typed error that names it
 * (T-27 (2)): a key that is no role, and a field of a role's entry that the role does not have, in the file's order.
 * The coordinator's context message names them (src/runtime/context-message.ts), as it names the ignored entries of
 * the limits file (R-062). A file that is missing or no JSON object names none, since every start refuses on it; a
 * file that cannot be read refuses with ROUTE_MISSING as `jobRoute` does, naming no role (`readRoutes`).
 */
export function ignoredRoutes(root: string): readonly BadData[] {
	const text = readRoutes(routesFile(root), "ROUTE_MISSING");
	return text === undefined ? [] : unknownEntries(text);
}

/** The unknown keys and fields of a routes file whose text is `text` (`ignoredRoutes`). */
function unknownEntries(text: string): readonly BadData[] {
	const routes = parseJson(PLANT_ROUTES, text, object());
	if (routes instanceof LimenError) {
		return [];
	}
	const ignored: BadData[] = [];
	for (const [key, value] of routes) {
		const role = ROUTE_ROLES.find((known) => known === key);
		if (role === undefined) {
			ignored.push(
				refusedValue(PLANT_ROUTES, { field: key, expected: `one of the roles ${listed(ROUTE_ROLES)}`, got: value }),
			);
			continue;
		}
		const entry = checkValue(PLANT_ROUTES, value, object(), { field: role });
		const known = fieldsOf(role);
		for (const [field, got] of entry instanceof LimenError ? [] : entry) {
			if (!known.includes(field)) {
				const expected = `one of the fields ${listed(known)}`;
				ignored.push(refusedValue(PLANT_ROUTES, { field: at(role, field), expected, got }));
			}
		}
	}
	return ignored;
}

/**
 * The lines of `limen migrate`'s report for a routes file whose text is `text`, which `whose` names (R-152 Change 8):
 * one when there is no file or it is no JSON object, else one for each of the coordinator, the worker and the reviewer
 * that has no valid entry, since every start of those roles refuses; none when each has one. It reads no file and
 * writes none: the owner sets the routes through the owner channel's land-owner (D-182 (2), (3)).
 */
export function missingRouteLines(whose: string, text: string | undefined): string[] {
	const file = `${whose} ${PLANT_ROUTES}`;
	const tail = "there through the owner channel's land-owner";
	const routes = text === undefined ? undefined : parseJson(PLANT_ROUTES, text, object());
	if (routes === undefined || routes instanceof LimenError) {
		const state = routes === undefined ? "does not exist" : "is no JSON object";
		return [
			`routes: ${file} ${state}, so every job start and the coordinator's start refuse until the owner sets each role's route ${tail}`,
		];
	}
	const core: readonly RouteRole[] = ["coordinator", "worker", "reviewer"];
	return core.flatMap((role) =>
		validEntry(routes.get(role), role)
			? []
			: [
					`routes: ${file} has no valid ${role} entry, so every ${role} start refuses until the owner sets ${role}'s ${together(fieldsOf(role))} ${tail}`,
				],
	);
}

/**
 * The line of `limen migrate`'s report for a routes file whose text is `text` that still holds the key of the cut
 * keeper (R-165 Change 4): the file is an owner file, which keeps the key until the owner removes it through the owner
 * channel, so the report names it; none when the file holds no such key, is missing or is no JSON object. It reads no
 * file and writes none (D-182 (2), (3)).
 */
export function cutRouteLines(text: string | undefined): string[] {
	const routes = text === undefined ? undefined : parseJson(PLANT_ROUTES, text, object());
	if (routes === undefined || routes instanceof LimenError || !routes.has(CUT_ROUTE)) {
		return [];
	}
	return [`${CUT_ROUTE} route in ${PLANT_ROUTES}: no longer read; remove it through the owner channel`];
}

/** Whether `value` is a valid entry of `role`: an object whose every field of the role holds. */
function validEntry(value: unknown, role: RouteRole): boolean {
	const entry = checkValue(PLANT_ROUTES, value, object(), { field: role });
	if (entry instanceof LimenError) {
		return false;
	}
	const valid = (field: string, validator: Validator<unknown>) =>
		!(checkValue(PLANT_ROUTES, entry.get(field), validator, { field: at(role, field) }) instanceof LimenError);
	return fieldsOf(role).every((field) => valid(field, field === "timeout" ? duration : WORD));
}
