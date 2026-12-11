import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
	arrayOf,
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
// the file's team list gave at group start and its run records (R-152 Decision 3, R-208). The file is read through the
// boundary module (T-27 (2)).
export const PLANT_ROUTES = ".agents/limen/routes.json";

/**
 * The keys of the routes file whose entry is one route: the owner-facing coordinator, which is no job, and each job role
 * that starts outside a group (R-152 Decision 2). A group's team takes its route from the team list (`ROUTE_LISTS`),
 * and its members take their team's, so no such key names a group role.
 */
export const ROUTE_ROLES = ["coordinator", "worker", "reviewer", "researcher", "judge", "quality"] as const;
/**
 * The keys of the routes file whose entry is a list of routes, one an entry, each a provider, a model and a reasoning
 * level, and the start that reads it: `team`, a group's teams in their order, team-1 first, whose key is the word of
 * the team's job role (D-254 (2), A-030). An entry has no time limit, since a team's job runs on the group's deadline,
 * its `--timeout` (A-075, R-208 Decision 1).
 */
const ROUTE_LISTS = { team: "group" } as const;
type RouteList = keyof typeof ROUTE_LISTS;
/** Every key of the routes file that a start reads, which `ignoredRoutes` names a key outside of. */
export const ROUTE_KEYS: readonly string[] = [...ROUTE_ROLES, ...Object.keys(ROUTE_LISTS)];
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
 * The routes of a group's teams in the project at `root`, from its published copy's routes file: the entries of its
 * team list, in order, each a provider, a model and a reasoning level (`routeList`). Group start records them in the
 * run, from which every job of a team and its workers take their team's route (R-152 Decision 7, R-208 Change 2).
 */
export function teamRoutes(root: string): readonly RoleRoute[] {
	return routeList(routesFile(root), "team");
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
		const field = at(key, "timeout");
		throw environmentError("ROUTE_MISSING", gap(timeout.message, key, field), routeRequest(key, field));
	}
	return { ...roleRoute(file, entry, key, "ROUTE_MISSING"), timeout };
}

/**
 * The `next` of a ROUTE_MISSING whose step is the owner's change of the routes file (T-21 (1), R-068 Change 10): the
 * ready request for `field` of the entry of `role`, by its path, or for its whole entry. COORDINATOR_ROUTE, the start
 * tool's, has none, since no coordinator runs to ask.
 */
function routeRequest(role: RouteRole, field: string | undefined): string {
	const what = field ?? `the ${role} entry (${together(fieldsOf(role))})`;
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
	return routeFields(file, entry, role, (why, field) =>
		environmentError(code, gap(why, role, field), code === "ROUTE_MISSING" ? routeRequest(role, field) : null),
	);
}

/**
 * The provider, the model and the reasoning level of `entry`, the value of the routes file `file` at the path `place`,
 * each one word, as Pi takes them: the one reader of a route's three fields, which a role's entry and a list's entry
 * take (T-25 (2)); a field that is missing or no word throws what `refusal` makes of the reason and the field's path.
 */
function routeFields(
	file: string,
	entry: ReadonlyMap<string, unknown>,
	place: string,
	refusal: (why: string, field: string) => LimenError,
): RoleRoute {
	const word = (name: (typeof COORDINATOR_FIELDS)[number]): string => {
		const field = at(place, name);
		const value = checkValue(file, entry.get(name), WORD, { field });
		if (value instanceof LimenError) {
			throw refusal(value.message, field);
		}
		return value;
	};
	return { provider: word("provider"), model: word("model"), thinking: word("thinking") };
}

/**
 * The routes of the list `key` in the routes file `file`, in its order, each entry read by `listEntry`. A file that is
 * missing or no JSON object, no `key`, a value that is no list, an empty list or a bad entry refuses with ROUTE_MISSING
 * (exit code 4), naming the file and the field, with the owner's request in `next`, as a role's entry does (A-030); so
 * does a file that cannot be read, named with the reason (`readRoutes`).
 */
function routeList(file: string, key: RouteList): readonly RoleRoute[] {
	const list = listValue(file, readRoutes(file, "ROUTE_MISSING"), key);
	if (typeof list === "string") {
		throw environmentError("ROUTE_MISSING", list, listRequest(key, undefined));
	}
	return list.map((value, index) => listEntry(file, value, key, index));
}

/** Any value, as a list's entries are before `listEntry` reads each. */
const ANY: Validator<unknown> = (value) => value;

/**
 * The entries of the list `key` in the routes file `file` whose text is `text`, or why it holds none, the refusal's
 * message: no file, a text that is no JSON object, no key, a value that is no list, or an empty list.
 */
function listValue(file: string, text: string | undefined, key: RouteList): readonly unknown[] | string {
	if (text === undefined) {
		return listGap(`${file} does not exist`, key, undefined);
	}
	const routes = parseJson(file, text, object());
	if (routes instanceof LimenError) {
		return listGap(routes.message, key, undefined);
	}
	if (!routes.has(key)) {
		return listGap(`${file} has no ${key} list`, key, undefined);
	}
	const list = checkValue(file, routes.get(key), arrayOf(ANY), { field: key });
	if (list instanceof LimenError) {
		return listGap(list.message, key, undefined);
	}
	return list.length === 0 ? listGap(`${file} holds an empty ${key} list`, key, undefined) : list;
}

/**
 * The route of the entry `index` of the list `key` in the routes file `file`, whose value is `value`: the one reader of
 * a list's entry (T-25 (2)), which a researchers' list takes too (D-251 (2)). An entry that is no object, or whose
 * field is missing or no word, refuses with ROUTE_MISSING naming the file and that entry's field, counted from 0 as
 * the boundary module names a list's entry, with the owner's request for that field in `next`.
 */
function listEntry(file: string, value: unknown, key: RouteList, index: number): RoleRoute {
	const place = at(key, String(index));
	const refusal = (why: string, field: string) =>
		environmentError("ROUTE_MISSING", listGap(why, key, field), listRequest(key, field));
	const entry = checkValue(file, value, object(), { field: place });
	if (entry instanceof LimenError) {
		throw refusal(entry.message, place);
	}
	return routeFields(file, entry, place, refusal);
}

/** The whole list `key`, as a refusal and its request name it. */
function listWhole(key: RouteList): string {
	return `the ${key} list, one route of ${together(COORDINATOR_FIELDS)} per ${key}`;
}

/**
 * A refusal's message of the list `key`: why the file gives no route there, `why`, then that every start that reads the
 * list refuses until the owner sets the field `field`, or the whole list, through the owner channel's land-owner.
 */
function listGap(why: string, key: RouteList, field: string | undefined): string {
	return `${why}; every ${ROUTE_LISTS[key]} start refuses until the owner sets ${field ?? listWhole(key)} in that file through the owner channel's land-owner`;
}

/** The `next` of a refusal of the list `key`: the owner's ready request for `field` of it, or for the whole list. */
function listRequest(key: RouteList, field: string | undefined): string {
	const what = field ?? listWhole(key);
	return ownerRequest({
		need: `${what} set in ${PLANT_ROUTES}`,
		without: `no ${ROUTE_LISTS[key]} of this project starts`,
		question: `Which route do you set for ${what}?`,
	});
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
 * (T-27 (2)): a key that is no role, and a field of a role's entry that the role does not have or of a list's entry
 * that is no route's field, such as a team's `timeout` (R-208 Decision 1), in the file's order.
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
		if (role !== undefined) {
			ignored.push(...unknownFields(value, role, fieldsOf(role)));
		} else if (isRouteList(key)) {
			// A list that is no list holds no entry to name: every start that reads it refuses (`listValue`).
			const entries: readonly unknown[] = Array.isArray(value) ? value : [];
			ignored.push(
				...entries.flatMap((entry, index) => unknownFields(entry, at(key, String(index)), COORDINATOR_FIELDS)),
			);
		} else {
			ignored.push(
				refusedValue(PLANT_ROUTES, { field: key, expected: `one of the roles ${listed(ROUTE_KEYS)}`, got: value }),
			);
		}
	}
	return ignored;
}

/** Whether `key` is a key of the routes file whose entry is a list of routes (`ROUTE_LISTS`). */
function isRouteList(key: string): key is RouteList {
	return Object.hasOwn(ROUTE_LISTS, key);
}

/**
 * The fields of `value`, the entry at the path `place` of a routes file, that are not among `known`, each as the typed
 * error that names it; none for a value that is no object, which every start that reads it refuses.
 */
function unknownFields(value: unknown, place: string, known: readonly string[]): BadData[] {
	const entry = checkValue(PLANT_ROUTES, value, object(), { field: place });
	const expected = `one of the fields ${listed(known)}`;
	return [...(entry instanceof LimenError ? [] : entry)].flatMap(([field, got]) =>
		known.includes(field) ? [] : [refusedValue(PLANT_ROUTES, { field: at(place, field), expected, got })],
	);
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
