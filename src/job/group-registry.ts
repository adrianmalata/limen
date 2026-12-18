// The group registry (T-18), `.limen/groups/<id>/`: a run's file and its readers, a member's place in its group, the
// run's lock, its launch slots and the round folders. The group's coordinator is the project's registered one (A-033,
// R-206 Change 3), which no file of the run names: a coordinator's command that names its group refuses NOT_COORDINATOR
// from any other process (`groupIdentity`).
import { readdir } from "node:fs/promises";
import { dirname, isAbsolute } from "node:path";
import { atomicWrite } from "../atomic-write.ts";
import { object, parseJson } from "../boundary.ts";
import { endedJobEnvironment, transport } from "../config.ts";
import { withLock } from "../lock.ts";
import { stateChanged } from "../operation.ts";
import { environmentError, LimenError, refused, usageError } from "../outcome.ts";
import { limenRoot } from "../project/git.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import { startLimen } from "../runtime/launcher.ts";
import { ownerState } from "../runtime/liveness.ts";
import { codeOf, missingPath } from "../system-error.ts";
import { isTerminal, SESSION_ID } from "./job.ts";
import { type FileStart, GROUP_ID, jobFolderFileStart, readRecord, recordedRole, TEAM_ROLE } from "./record.ts";

export type GroupMember = {
	id: string;
	team: string;
	/** A team's own job, `team`, which a run written before R-208 names `coordinator` (`recordedRole`), or a worker. */
	role: typeof TEAM_ROLE | "worker";
	parent?: string;
	deadline: number;
	/** The round a team's own job works; workers carry none. */
	round?: number;
};
/** One team's model route: every job of that team runs on it. */
export type TeamRoute = { engine: string; provider: string; model: string; thinking: string };
export type GroupRun = {
	id: string;
	root: string;
	feature: string;
	/**
	 * The Pi session and Herdr pane of the group's coordinator, which a run written before R-206 names, under the older
	 * names `OLDER_RUN_FIELDS` gives; nothing reads them, since the group's coordinator is the project's registered one
	 * (R-206 Decision 1), and `limen migrate` names such a run while it is open.
	 */
	coordinatorSession?: string;
	coordinatorPane?: string;
	startedAt: number;
	teams: string[];
	/** The route of each team; a run written before per-team routes has none and never advances (`teamRoute`). */
	routes?: Record<string, TeamRoute>;
	workersPerTeam: number;
	/** Round names in order; the first is every team's first job. */
	rounds: string[];
	/** Index of the round now running. */
	round: number;
	/** Set once the last round ended; the coordinator hears the result once. */
	finishedAt?: number;
	deadline: number;
	reserveMs: number;
	stopped: boolean;
	/**
	 * Whether `limen group close` closed the run, false from its start; a run that holds no such field is closed for no
	 * reader, and open for none that asks `closed === false`, as `retainedGroupJob` does.
	 */
	closed?: boolean;
	members: GroupMember[];
	teamExtensions?: Record<string, string[]>;
	/**
	 * The team whose first-round job a group start could not start, with why and when: the start's failed step, until
	 * the same start run again starts every team (src/job/group-control.ts). A run written before R-092 has none.
	 */
	startFailure?: { team: string; message: string; at: number };
	/**
	 * The job `limen group land` made of the final result, whose record names this run in `landsGroup` (A-045, R-205): its
	 * last step, so the same land run again prints it and makes no second one. A run written before R-205 has none
	 * (D-079).
	 */
	landJob?: string;
};
export type GroupIdentity = { run: GroupRun; member?: GroupMember; recipient: string };
/** The form of the id `limen group start` gives a run, a UUID (`randomUUID`, src/job/group-control.ts). */
export const RUN_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
/**
 * The form of a team's name, `team-N` in the order of the team list of the routes file that its start read
 * (src/job/group-control.ts, R-208).
 */
export const TEAM_NAME = /^team-[1-9]\d*$/;
export const groupPath = (run: Pick<GroupRun, "root" | "id">): string => `${run.root}/.limen/groups/${run.id}`;
/**
 * The folder of the results of the round `round` of `run`, counted from 0: `rounds/<n>-<name>/`, counted from 1, which
 * holds each team's result once the round ended, as `<team>.md`.
 */
export const roundFolder = (run: Pick<GroupRun, "root" | "id" | "rounds">, round: number): string =>
	`${groupPath(run)}/rounds/${round + 1}-${run.rounds[round]}`;
/**
 * The text of a team's file in a round's folder once the round ended: its job's final message `result`, or for a job
 * that left none Limen's placeholder, which names the `state` the job ended in and, for one that did not end done, the
 * `reason` of its end. The one builder of that text (R-206 Decision 10): the end of a round writes it
 * (src/job/group-rounds.ts), and a group's wake tells a done final job's placeholder from a synthesis by it
 * (src/project/project-wake.ts), so neither copies the other's text.
 */
export function roundResultText(result: string, state: string, reason: string): string {
	return `${result || `(no final message; the job ended ${state || "without a state"}${reason ? `: ${reason}` : ""})`}\n`;
}
export function teamRoute(run: GroupRun, team: string): TeamRoute {
	const route = run.routes?.[team];
	if (!route) {
		throw refused(
			"GROUP_NO_ROUTE",
			`group ${run.feature} (${run.id}) has no recorded route for ${team}; it predates per-team routes, so stop it and start a new run`,
			`limen group stop ${run.id}`,
		);
	}
	return route;
}
/** The team's own jobs in one round, newest last. */
export const roundJobs = (run: GroupRun, round: number): GroupMember[] =>
	run.members.filter((member) => member.role === TEAM_ROLE && (member.round ?? 0) === round);
/**
 * The round that writes the group's one result (T-35 (1)), which a start ends every group with
 * (src/job/group-control.ts). It is defined here, where `finalJob` reads it, so the packet, the rounds and the start
 * import it with no import cycle.
 */
export const FINAL_ROUND = "final";
/**
 * The job of the group's one final result (T-35 (2)): the first team job of the round the run ended in, when that round
 * is `final`; none when the run ended in another round, so each team's result is the run's.
 */
export function finalJob(run: GroupRun): GroupMember | undefined {
	return run.rounds[run.round] === FINAL_ROUND ? roundJobs(run, run.round)[0] : undefined;
}
/**
 * Whether `member` names its job and its team in the forms Limen gives them. A job can write the run's file, so a
 * reader checks both before it joins either into a path (T-27 (2), R-077): the group's wake
 * (src/project/project-wake.ts) and the next of a land refused for a job of the group (src/job/landing.ts).
 */
export const ofLimenForm = (member: Pick<GroupMember, "id" | "team">): boolean =>
	SESSION_ID.test(member.id) && TEAM_NAME.test(member.team);
/** Where a run's id comes from, as `readRun` says what its refusal is. */
type RunSource = "argument" | "record";

/**
 * The run `id` of the project at `root`. `source` says where the id comes from: the command line or a member's own
 * environment, whose id that names no run is a usage error (exit 2), or a job's record, whose group is gone or
 * malformed: a refusal (exit 1), since the command itself was well formed (T-02). A run's file that is no JSON object
 * is damaged data, GROUP_RECORD (T-01). Its read is `readRunSync`'s, the one read of a run file (T-25 (1)).
 */
export async function readRun(root: string, id: string, source: RunSource = "argument"): Promise<GroupRun> {
	return readRunSync(root, id, source);
}

/**
 * The run `id` of the project at `root`, as `readRun` gives it, read with no wait, as the hook reads it to compute a
 * group's wake (src/project/project-wake.ts): its text (`runText`), the role of each member as the one mapping of the
 * team's role gives it (`recordedRole`, R-208 Change 4), and the defaults of an older Limen's run (`runOf`).
 */
export function readRunSync(root: string, id: string, source: RunSource = "argument"): GroupRun {
	const run = presentRun(root, id, source);
	if (run === undefined) {
		throw noRun(id, source);
	}
	return run;
}

/**
 * The run `id` of the project at `root`, as `readRunSync` reads it, or undefined when nothing is at its file's path, an
 * absence its caller names itself, as a land of a job whose record names a group that is gone does
 * (src/job/landing.ts).
 */
export function presentRun(root: string, id: string, source: RunSource): GroupRun | undefined {
	const file = runFile(root, id, source);
	const text = runText(file, id);
	return text === undefined ? undefined : runOf(file, id, text);
}

/** The largest run file a read takes, as large as a job's record may be; a larger one is damaged data (T-10). */
const RUN_BYTES = 1024 * 1024;

/**
 * The text of the run file `file` of the group `id` under the record module's read rule (`jobFolderFileStart`, R-052
 * Decision 8), since a job can put any file at its path: it follows no link and waits on no pipe, and takes only a
 * regular file with one name within `RUN_BYTES`. Nothing at the path gives undefined, which `readRunSync` makes no run
 * (`noRun`); a file of another kind or size is GROUP_RECORD; any other failure of the file system to read it is
 * GROUP_UNREADABLE (exit code 4), each naming the file, so no reader of a run meets a raw error of the file system
 * (R-206 review round 3, R-208 Change 6).
 */
function runText(file: string, id: string): string | undefined {
	let read: FileStart | undefined;
	try {
		read = jobFolderFileStart(file, RUN_BYTES);
	} catch (error) {
		throw unreadRun(error, file, id);
	}
	if (read === undefined) {
		return undefined;
	}
	if (read.size > RUN_BYTES) {
		throw refused("GROUP_RECORD", `the run file ${file} of group ${id} is larger than ${RUN_BYTES} bytes`);
	}
	return read.start.toString("utf8");
}

/**
 * The typed error of a run file that `jobFolderFileStart` failed to read with `error`: GROUP_RECORD for a file it does
 * not take (BAD_DATA), GROUP_UNREADABLE with the reason for a failure of the file system, such as a folder above it that
 * is a file or no right to read it; any other error, which no read of a file gives, as it is.
 */
function unreadRun(error: unknown, file: string, id: string): unknown {
	if (error instanceof LimenError) {
		return error.code === "BAD_DATA"
			? refused("GROUP_RECORD", `the run file of group ${id} does not read: ${error.message}`)
			: error;
	}
	if (codeOf(error) === undefined) {
		return error;
	}
	const reason = error instanceof Error ? error.message : String(error);
	return environmentError("GROUP_UNREADABLE", `the run file ${file} of group ${id} cannot be read: ${reason}`);
}

/** The file of the run `id` of the project at `root`; an id that is no group's is refused as `source` says. */
function runFile(root: string, id: string, source: RunSource): string {
	if (!GROUP_ID.test(id)) {
		const message = `invalid group ID ${JSON.stringify(id)}; run limen group start FEATURE with the group settings`;
		throw source === "record" ? refused("RECORD_GROUP_ID", message) : usageError("BAD_GROUP_ID", message);
	}
	return `${root}/.limen/groups/${id}/run.json`;
}

/** The error of the run `id` whose file is not there: that no run is there, as `source` says. */
function noRun(id: string, source: RunSource): LimenError {
	const message = `no group record for ${id}; run limen group start FEATURE with the group settings`;
	return source === "record" ? refused("GROUP_GONE", message) : usageError("GROUP_NOT_FOUND", message);
}

/**
 * The run `id` that `text`, the content of its `file`, holds, with the defaults of the runs older Limens wrote, as a
 * typed value (T-27 (2)): a job can write the file, and its readers index, count and print its fields, a group's wake
 * among them (src/project/project-wake.ts), so a value of another form is GROUP_RECORD, named by its field and never by
 * its value, not a TypeError of a later read (R-206 Decisions 11 and 12). The fields every Limen's start wrote are
 * required; those an older Limen's run lacks are optional (`routes`, `closed`, `finishedAt` and the later ones), and
 * `rounds` and `round` take the one round of team jobs a run had before rounds, so no default changes what an old run
 * does (R-231 Deviation 5). The fields no reader takes, such as an older run's route words, stay as the file holds them,
 * so a writer that rewrites the run keeps them; the coordinator's session and pane of a run before R-206 take their
 * names of now (`coordinatorFields`).
 */
function runOf(file: string, id: string, text: string): GroupRun {
	const fields = runJson(file, id, text);
	const take = <T>(field: string, form: RunForm<T>, value: unknown = fields.get(field)): T => {
		if (!form.holds(value)) {
			throw refused("GROUP_RECORD", `invalid ${field} in group ${id}: expected ${form.expected}`);
		}
		return value;
	};
	const optional = <T>(field: string, form: RunForm<T>): T | undefined =>
		fields.has(field) ? take(field, form) : undefined;
	// A run recorded before rounds had one round of team jobs; without routes it never advances.
	const rounds = take("rounds", textList("a list of round names"), fields.get("rounds") ?? ["draft"]);
	const round = take("round", indexOf(rounds), fields.get("round") ?? 0);
	const listed = take("members", MEMBER_OBJECTS);
	const finishedAt = optional("finishedAt", FINISH);
	const closed = optional("closed", FLAG);
	const teamExtensions = optional("teamExtensions", extensionsOf(fields.get("teams")));
	// A land job is printed and read by its id, so a value that names no job is damaged data, never a path (R-205).
	const landJob = optional("landJob", LAND_JOB);
	const members = listed.map((member, index) => memberOf(member, `members[${index}]`, id, take));
	const routes = optional("routes", ROUTES);
	const startFailure = optional("startFailure", START_FAILURE);
	return {
		...Object.fromEntries([...fields].filter(([field]) => !OLDER_FIELD_NAMES.has(field))),
		id: take("id", TEXT),
		root: take("root", TEXT),
		feature: take("feature", TEXT),
		startedAt: take("startedAt", NUMBER),
		teams: take("teams", textList("a list of team names")),
		workersPerTeam: take("workersPerTeam", NUMBER),
		rounds,
		round,
		deadline: take("deadline", NUMBER),
		reserveMs: take("reserveMs", NUMBER),
		stopped: take("stopped", FLAG),
		members,
		...(finishedAt === undefined ? {} : { finishedAt }),
		...(closed === undefined ? {} : { closed }),
		...(teamExtensions === undefined ? {} : { teamExtensions }),
		...(landJob === undefined ? {} : { landJob }),
		...(routes === undefined ? {} : { routes }),
		...coordinatorFields(fields, take),
		...(startFailure === undefined ? {} : { startFailure }),
	};
}

/**
 * The fields of the group's coordinator's session and pane, each by its name of now, as a run written before R-206
 * names them, by the word an older Limen gave a group's coordinator (T-18, R-260 Decision 1).
 */
const OLDER_RUN_FIELDS = { coordinatorSession: "lead", coordinatorPane: "leadPane" } as const;
/** The older names of `OLDER_RUN_FIELDS`, which the run's reader takes and a writer of the run no longer writes. */
const OLDER_FIELD_NAMES: ReadonlySet<string> = new Set(Object.values(OLDER_RUN_FIELDS));

/**
 * The group's coordinator's session and pane of a run's `fields`, each under its name of now, read under its older
 * name (`OLDER_RUN_FIELDS`) where the run holds no field of the name of now, so a writer that rewrites the run writes
 * the name of now alone; one the run holds under neither name is left out. `take` refuses a value that is no text.
 */
function coordinatorFields(
	fields: ReadonlyMap<string, unknown>,
	take: Take,
): Pick<GroupRun, "coordinatorSession" | "coordinatorPane"> {
	const named = (field: keyof typeof OLDER_RUN_FIELDS): string | undefined => {
		const name = fields.has(field) ? field : OLDER_RUN_FIELDS[field];
		return fields.has(name) ? take(name, TEXT) : undefined;
	};
	const [session, pane] = [named("coordinatorSession"), named("coordinatorPane")];
	return {
		...(session === undefined ? {} : { coordinatorSession: session }),
		...(pane === undefined ? {} : { coordinatorPane: pane }),
	};
}

/** The form of a field of a run's file: whether a value has it, and the form in words, which a refusal names. */
type RunForm<T> = { readonly holds: (value: unknown) => value is T; readonly expected: string };
/** How `runOf` takes the field `field` of the form `form`, or the value `value` it read itself, or refuses it. */
type Take = <T>(field: string, form: RunForm<T>, value?: unknown) => T;

/** Whether `value` is a JSON object, not a list. */
function isFields(value: unknown): value is Readonly<Record<string, unknown>> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
const TEXT: RunForm<string> = { holds: (value) => typeof value === "string", expected: "a text" };
const NUMBER: RunForm<number> = { holds: (value) => typeof value === "number", expected: "a number" };
const FLAG: RunForm<boolean> = { holds: (value) => typeof value === "boolean", expected: "true or false" };
const FINISH: RunForm<number> = {
	holds: (value): value is number => Number.isSafeInteger(value),
	expected: "the time the run finished, in milliseconds",
};
/** A list of texts, `expected` in words. */
function textList(expected: string): RunForm<string[]> {
	return { holds: (value) => Array.isArray(value) && value.every((each) => typeof each === "string"), expected };
}
/** The index of one of `rounds`. */
function indexOf(rounds: readonly string[]): RunForm<number> {
	return {
		holds: (value): value is number =>
			Number.isSafeInteger(value) && Number(value) >= 0 && Number(value) < rounds.length,
		expected: "the index of one of its rounds",
	};
}
const MEMBER_OBJECTS: RunForm<Readonly<Record<string, unknown>>[]> = {
	holds: (value) => Array.isArray(value) && value.every(isFields),
	expected: "a list of member objects",
};
/** The team lists of a run whose teams are `teams`: complete for its teams, each a list of absolute local paths. */
function extensionsOf(teams: unknown): RunForm<Record<string, string[]>> {
	// The lists are complete for the run's teams, so teams that are no list are damaged too, never read as one.
	return {
		holds: (value): value is Record<string, string[]> =>
			isFields(value) &&
			Array.isArray(teams) &&
			Object.keys(value).length === teams.length &&
			teams.every((team) => {
				const paths = typeof team === "string" && Object.hasOwn(value, team) ? value[team] : undefined;
				return Array.isArray(paths) && paths.every((path) => typeof path === "string" && isAbsolute(path));
			}),
		expected: "complete team lists of absolute local paths",
	};
}
const LAND_JOB: RunForm<string> = {
	holds: (value): value is string => typeof value === "string" && SESSION_ID.test(value),
	expected: "the id of the group's land job",
};
const ROUTE: RunForm<TeamRoute> = {
	holds: (value): value is TeamRoute =>
		isFields(value) && ["engine", "provider", "model", "thinking"].every((key) => typeof value[key] === "string"),
	expected: "a route of its engine, provider, model and thinking",
};
const ROUTES: RunForm<Record<string, TeamRoute>> = {
	holds: (value): value is Record<string, TeamRoute> => isFields(value) && Object.values(value).every(ROUTE.holds),
	expected: "a route of its engine, provider, model and thinking for each team",
};
const START_FAILURE: RunForm<{ team: string; message: string; at: number }> = {
	holds: (value): value is { team: string; message: string; at: number } =>
		isFields(value) &&
		typeof value.team === "string" &&
		typeof value.message === "string" &&
		typeof value.at === "number",
	expected: "the team, the message and the time of a start that failed",
};
/**
 * The roles of a member as Limen reads them (`recordedRole`): a team's own job or a worker. Its words are read when the
 * module loads, before the record module's `TEAM_ROLE` is, since the two modules import each other.
 */
const MEMBER_ROLE: RunForm<typeof TEAM_ROLE | "worker"> = {
	holds: (value): value is typeof TEAM_ROLE | "worker" => value === TEAM_ROLE || value === "worker",
	expected: "a team's role or a worker's",
};
/** A round of a member: a whole number from 0. */
const MEMBER_ROUND: RunForm<number> = {
	holds: (value): value is number => Number.isSafeInteger(value) && Number(value) >= 0,
	expected: "the index of a round",
};

/**
 * The member `fields`, the entry `field` of the members of the run `id`, as a typed value: its job, its team, its
 * deadline, and its role as the one mapping of the team's role gives it (`recordedRole`, R-208 Change 4); its parent and
 * its round when the entry holds them. Each field of another form is refused by `take`.
 */
function memberOf(fields: Readonly<Record<string, unknown>>, field: string, id: string, take: Take): GroupMember {
	const named = (key: string) => `${field}.${key}`;
	const role = take(named("role"), TEXT, fields.role);
	return {
		...fields,
		id: take(named("id"), TEXT, fields.id),
		team: take(named("team"), TEXT, fields.team),
		role: take(named("role"), MEMBER_ROLE, recordedRole(role, id)),
		deadline: take(named("deadline"), NUMBER, fields.deadline),
		...("parent" in fields ? { parent: take(named("parent"), TEXT, fields.parent) } : {}),
		...("round" in fields ? { round: take(named("round"), MEMBER_ROUND, fields.round) } : {}),
	};
}

/**
 * The JSON object `text`, the content of the run file `file` of the group `id`, holds, parsed by the boundary module
 * (T-27 (2)); GROUP_RECORD for no JSON and for a value that is no object, naming the file and never its text, which a
 * job can write (T-01, R-206 Decision 12).
 */
function runJson(file: string, id: string, text: string): ReadonlyMap<string, unknown> {
	const fields = parseJson(file, text, object());
	if (fields instanceof LimenError) {
		const what = fields.expected === "JSON" ? "is no JSON" : "holds no JSON object";
		throw refused("GROUP_RECORD", `the run file ${file} of group ${id} ${what}`);
	}
	return fields;
}
export async function saveJson(path: string, value: unknown): Promise<void> {
	await atomicWrite(path, `${JSON.stringify(value, null, 2)}\n`);
}
/**
 * The group registry's lock on `directory`, for a run's file, a launch, prune and the start queue: one call of the lock
 * module (src/lock.ts, A-018), which takes over the lock of a gone owner and never evicts a live one. `wait`, the
 * default, waits at most 60 s; `skip` makes one attempt and returns undefined while a live owner holds the lock.
 */
export function groupLock<T>(directory: string, operation: () => Promise<T>, mode: "skip"): Promise<T | undefined>;
export function groupLock<T>(directory: string, operation: () => Promise<T>, mode?: "wait"): Promise<T>;
export function groupLock<T>(
	directory: string,
	operation: () => Promise<T>,
	mode?: "skip" | "wait",
): Promise<T | undefined> {
	return mode === "skip"
		? withLock({ folder: directory }, operation, { mode: "skip" })
		: withLock({ folder: directory }, operation);
}
export async function runs(root: string): Promise<GroupRun[]> {
	const result: GroupRun[] = [];
	for (const id of await runFolders(root)) {
		if (id.startsWith(".")) {
			continue;
		}
		result.push(await readRun(root, id));
	}
	return result.sort((left, right) => left.startedAt - right.startedAt);
}

/**
 * The names in the groups folder of the project at `root`; none when the folder is not there, as in a project that
 * never started a group (an expected absence, T-01). Any other failure to read it goes on.
 */
async function runFolders(root: string): Promise<string[]> {
	try {
		return await readdir(`${root}/.limen/groups`);
	} catch (error) {
		if (missingPath(error)) {
			return [];
		}
		throw error;
	}
}
/**
 * The recipient the coordinator's own command acts as, the author and the team of a finding the coordinator shares with
 * the teams (src/job/group-events.ts).
 */
export const COORDINATOR_RECIPIENT = "coordinator";
/**
 * The caller's place in a group: a member by the group variables of its environment, checked against the run's roster,
 * or, with no group variable, the coordinator of the run `explicitId` names when the caller is the project's
 * registered one (`registeredCoordinator`, A-033, R-206 Change 3; NOT_COORDINATOR otherwise), a state condition that no
 * variable decides. A member's shell sets its variables and can drop them, so a check keyed on a member's identity is a
 * mistake guard, not a boundary (A-029): of those only a spawn's has a state condition that holds without them, the job
 * slots of `maxJobs` (src/job/job-slots.ts), and a member that drops them is a job, whose scope the coordinator's check
 * refuses; the others have none, since one account's processes can reach each other's files and variables, which G2
 * accepts.
 */
export async function groupIdentity(cwd: string, explicitId?: string): Promise<GroupIdentity | undefined> {
	const memberId = transport("LIMEN_JOB_ID");
	const groupId = transport("LIMEN_GROUP_ID");
	if (groupId) {
		const root = transport("LIMEN_CONTEXT_ROOT");
		if (!root || !memberId) {
			throw refused(
				"GROUP_CONTEXT",
				"this job has incomplete group membership; run limen status --all to inspect its job record",
				"limen status --all",
			);
		}
		const run = await readRun(root, groupId);
		const member = run.members.find((entry) => entry.id === memberId);
		if (!member || member.team !== transport("LIMEN_TEAM_ID") || (explicitId && explicitId !== run.id)) {
			throw refused(
				"GROUP_ROSTER",
				`this job does not match group ${run.feature} (${run.id})'s roster; run limen show ${memberId}`,
			);
		}
		return { run, member, recipient: member.id };
	}
	if (!explicitId) {
		return;
	}
	const root = limenRoot(cwd);
	const run = await readRun(root, explicitId);
	await requireCoordinator(root);
	return { run, recipient: COORDINATOR_RECIPIENT };
}
/**
 * Refuses, with NOT_COORDINATOR, a caller that is not the registered coordinator of the project at `root`, the
 * coordinator of every group of the project (A-033, R-206 Change 3): `group start` and every coordinator's command that
 * names its group.
 */
export async function requireCoordinator(root: string): Promise<void> {
	const coordinator = await registeredCoordinator(root);
	if (coordinator instanceof LimenError) {
		throw coordinator;
	}
}
export async function commandRoot(cwd: string): Promise<string> {
	return (await groupIdentity(cwd))?.run.root ?? limenRoot(cwd);
}
/**
 * Why `run` has no launch slot for a `role` job of `team` in `round`, or undefined when it has one: one team job per
 * round, the recorded number of workers per team, before the deadline and, for a worker, before the team's wrap-up
 * reserve. Validate refuses with it (T-38 (1)); the claim reads it again under the group lock.
 */
export function memberSlotProblem(
	run: GroupRun,
	team: string,
	role: GroupMember["role"],
	round = 0,
	now = Date.now(),
	givenBack: readonly string[] = [],
): LimenError | undefined {
	const status = `limen group status ${run.id}`;
	if (run.stopped || run.closed || now >= run.deadline) {
		return refused(
			"GROUP_CLOSED",
			`group ${run.feature} (${run.id}) is stopped, closed, or past its deadline; run limen group status ${run.id}`,
			status,
		);
	}
	if (!run.teams.includes(team)) {
		return refused(
			"GROUP_TEAM_UNKNOWN",
			`${team} is not in group ${run.feature} (${run.id})'s roster; run limen group status ${run.id}`,
			status,
		);
	}
	const used = run.members.filter(
		(entry) =>
			entry.team === team &&
			entry.role === role &&
			(role === "worker" || (entry.round ?? 0) === round) &&
			!givenBack.includes(entry.id),
	).length;
	if (used >= (role === TEAM_ROLE ? 1 : run.workersPerTeam)) {
		return refused(
			"GROUP_ALLOWANCE",
			`${team} has used its ${role === TEAM_ROLE ? `round ${round + 1} job` : "worker"} allowance; run limen group status ${run.id} before asking the coordinator`,
			status,
		);
	}
	if (memberDeadline(run, role) <= now) {
		return refused(
			"GROUP_NO_TIME",
			`group ${run.feature} (${run.id}) has no worker time left before the team wraps up; run limen group status ${run.id}`,
			status,
		);
	}
	return undefined;
}

/** The deadline of a `role` job of `run`: the run's own, or for a worker its wrap-up reserve earlier. */
function memberDeadline(run: GroupRun, role: GroupMember["role"]): number {
	return role === TEAM_ROLE ? run.deadline : run.deadline - run.reserveMs;
}

/**
 * Whether the job of `member` never ran: it has no record, or its record ended without ever running, as a launch that
 * failed after its member was claimed leaves it (T-38 (3)). Such a member gives its slot back to the start that runs
 * again (src/job/group-control.ts).
 */
export async function neverRan(run: Pick<GroupRun, "root">, member: GroupMember): Promise<boolean> {
	const record = await readRecord(`${run.root}/.limen/jobs/${member.id}`);
	return (
		record === undefined ||
		(isTerminal(record.state) && !record.transitions.some((transition) => transition.to === "running"))
	);
}

/**
 * Claims a launch slot under the group lock: the first write of a launch's `apply` (src/operation.ts). The launch's
 * validate found the slot free (`memberSlotProblem`), so a slot gone by now is a group that changed since then,
 * STATE_CHANGED (T-38 (2)), with nothing written. `replaces` names members whose jobs never ran (`neverRan`), whose
 * slots this claim takes; one that has run since then is a change as well.
 */
export async function claimMember(
	run: GroupRun,
	team: string,
	role: GroupMember["role"],
	id: string,
	parent?: string,
	round = 0,
	replaces: readonly string[] = [],
): Promise<GroupMember> {
	return groupLock(
		groupPath(run),
		async () => {
			const current = await readRun(run.root, run.id);
			for (const replaced of current.members.filter((member) => replaces.includes(member.id))) {
				if (!(await neverRan(current, replaced))) {
					throw stateChanged(`the job ${replaced.id} of ${team} in group ${current.feature} (${current.id})`);
				}
			}
			const problem = memberSlotProblem(current, team, role, round, Date.now(), replaces);
			if (problem) {
				throw stateChanged(`the launch slots of group ${current.feature} (${current.id}): ${problem.message}`);
			}
			const member: GroupMember = {
				id,
				team,
				role,
				deadline: memberDeadline(current, role),
				...(parent ? { parent } : {}),
				...(role === TEAM_ROLE ? { round } : {}),
			};
			current.members.push(member);
			await saveJson(`${groupPath(run)}/run.json`, current);
			return member;
		},
		"wait",
	);
}
/**
 * Runs `limen group advance` in its own process: a team job that ended may start the next round or finish the group.
 * Its environment holds no transport name of the finished job (`endedJobEnvironment`). It runs in a systemd user
 * scope of its own, and resolves once it runs there, so the end of the finished job's scope that follows cannot end it;
 * it rejects when it could not start.
 */
export async function startGroupAdvance(run: GroupRun): Promise<void> {
	await startLimen(["group", "advance", run.id], { cwd: run.root, env: endedJobEnvironment() });
}
export async function jobMembership(jobDir: string): Promise<GroupIdentity | undefined> {
	const id = (await readRecord(jobDir))?.group;
	if (!id) {
		return;
	}
	const root = dirname(dirname(dirname(jobDir)));
	const run = await readRun(root, id, "record");
	const member = run.members.find((entry) => `${root}/.limen/jobs/${entry.id}` === jobDir);
	if (!member) {
		throw refused(
			"GROUP_ROSTER",
			`job ${jobDir.split("/").at(-1)} is absent from group ${run.feature} (${run.id})'s roster; run limen group status ${run.id}`,
			`limen group status ${run.id}`,
		);
	}
	return { run, member, recipient: member.id };
}
export async function retainedGroupJob(jobDir: string): Promise<boolean> {
	return Boolean((await jobMembership(jobDir))?.run.closed === false);
}
/**
 * Why a member job is not over, or undefined when it is: its state says starting or running, the process its record
 * names still runs (its finish runs in that process after the terminal record), or it has no record yet. A process
 * that cannot be checked counts as running. Its worktree plays no part.
 */
export async function memberLive(root: string, member: GroupMember): Promise<string | undefined> {
	const record = await readRecord(`${root}/.limen/jobs/${member.id}`);
	if (!record) {
		return "it has no job record yet";
	}
	if (record.state === "starting" || record.state === "running") {
		return `its state is ${record.state}`;
	}
	if ((await ownerState(record.identity)) === "alive") {
		return `its owner process ${record.identity?.pid} still runs or cannot be checked`;
	}
	return undefined;
}
