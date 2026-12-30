// The operations of a group (T-26 (2)): its start with one job per team of the team list of the published routes file
// (R-208), its status, a finding shared with the other teams (src/job/group-events.ts), and the coordinator's stop and
// close. Each is an operation of T-38 (src/operation.ts): its validate makes every check before the first write. A
// start's team jobs come after its run.json, each a recorded step (its member in run.json), so the same start run again
// starts the teams that have none (T-38 (3)); a stop's steps after its stopped flag are idempotent, so a stop run again
// finishes them. Their text goes to `out`, which the shared wrapper prints at the end. The group's coordinator is the
// project's registered one (A-033, R-206 Change 3), which a start and every coordinator's command require
// (`requireCoordinator`, `groupIdentity`).
import { randomUUID } from "node:crypto";
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { atomicRename } from "../atomic-write.ts";
import { type Clock, heldWithin, processClock } from "../clock.ts";
import { transport } from "../config.ts";
import { limitMilliseconds, limitValue } from "../limit-registry.ts";
import { type Checked, cleanedUp, type Operation, runOperation, type StateView, stepFailure } from "../operation.ts";
import { type CommandText, type FailureClass, failureOf, LimenError, refused, usageError } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { commitHasFile, headCommit, repoRoot, worktreeState } from "../project/git.ts";
import { PROJECT_ROUTES, type RoleRoute, teamRoutes } from "../project/routes.ts";
import { COORDINATOR_START } from "../runtime/coordinator-registration.ts";
import { engineProfile, preflightEngine } from "../runtime/engine.ts";
import { normalizeWorkerExtensions } from "../runtime/worker-extensions.ts";
import { bestEffort, type SideFailureSink } from "../side.ts";
import { shareOperation, syncLifecycle } from "./group-events.ts";
import { roundNames } from "./group-packet.ts";
import type { GroupIdentity, GroupMember, GroupRun, TeamRoute } from "./group-registry.ts";
import {
	FINAL_ROUND,
	groupIdentity,
	groupLock,
	groupPath,
	memberLive,
	neverRan,
	readRun,
	requireCoordinator,
	runs,
	saveJson,
	startGroupAdvance,
} from "./group-registry.ts";
import { teamJobLabel } from "./group-rounds.ts";
import { parseDuration } from "./job.ts";
import { holdJobSlots } from "./job-slots.ts";
import { readRecord, recordOrDamage, TEAM_ROLE, transition } from "./record.ts";
import { ticketNumberOf } from "./rounds.ts";
import { checkedSpawn, type SpawnedRecord, type SpawnPlan, startChecked } from "./spawning.ts";
import { stopJob } from "./stopping.ts";

/** The time a group's teams keep to wrap up before its deadline, which its --timeout must pass (T-10). */
const WRAP_UP_RESERVE_MS = limitMilliseconds("group-reserve-seconds");
/** A group's time limit when its start gives no --timeout, in the --timeout form (A-075). */
const DEFAULT_TIMEOUT = `${limitValue("group-minutes")}m`;
/** The round of each team alone, which a start adds before a final round that --rounds holds alone (D-262 (7)). */
const DRAFT_ROUND = "draft";
/** A group's rounds when its start gives no --rounds, before the final round a start adds (`groupSettings`). */
const DEFAULT_ROUNDS = DRAFT_ROUND;
/** A round a start adds to --rounds and says so: final last when --rounds lacks it, draft before a lone final. */
type AddedRound = typeof FINAL_ROUND | typeof DRAFT_ROUND;

type GroupStartOptions = {
	readonly rounds: readonly string[];
	readonly workers: string;
	readonly timeout: string;
	readonly extensions: readonly string[];
	readonly teamSelections: Readonly<Record<string, readonly string[]>>;
};
/** A start's form; its teams are the entries of the team list of the published routes file, so no flag gives one. */
const GROUP_START =
	`run limen group start FEATURE [--rounds draft,critique,final] [--workers N] [--timeout ${DEFAULT_TIMEOUT}],` +
	` whose teams are the team list of ${PROJECT_ROUTES}`;
/** The engine every team runs on: Pi is the one engine (R-152), so a run records it beside each team's route. */
const TEAM_ENGINE = "pi";

/** `limen group start` as its flags give it, before any check. */
export type GroupStartRequest = {
	readonly folder: string;
	readonly rounds: string | undefined;
	readonly workers: string | undefined;
	readonly timeout: string | undefined;
	readonly extensions: readonly string[];
	readonly teamExtensions: readonly string[];
};
function groupStartOptions(request: GroupStartRequest): GroupStartOptions {
	return {
		rounds: (request.rounds ?? DEFAULT_ROUNDS).split(",").map((name) => name.trim()),
		workers: request.workers ?? "0",
		timeout: request.timeout ?? DEFAULT_TIMEOUT,
		extensions: request.extensions,
		teamSelections: teamExtensionPaths(request.teamExtensions),
	};
}
function teamExtensionPaths(values: readonly string[]): Record<string, string[]> {
	const paths: Record<string, string[]> = {};
	for (const value of values) {
		const selection = /^(team-[1-9]\d*)=(.+)$/.exec(value);
		if (!selection?.[1] || !selection[2]) {
			throw usageError("BAD_TEAM_EXTENSION", "invalid --team-extension; use team-N=PATH");
		}
		paths[selection[1]] = [...(paths[selection[1]] ?? []), selection[2]];
	}
	return paths;
}
/** What a start's flags give a new run; a rerun checks them too, and its run keeps its own (`validateGroupStart`). */
type GroupFlags = {
	readonly rounds: string[];
	/** The round the start added to --rounds (R-206 Change 6, D-262 (7)), or undefined when it added none. */
	readonly added: AddedRound | undefined;
	readonly workersPerTeam: number;
	readonly timeout: number;
};
/** A new run's flags with its teams and their routes, from the team list of the published routes file. */
type GroupSettings = GroupFlags & {
	readonly teams: string[];
	readonly routes: Record<string, TeamRoute>;
};
type GroupActivation = {
	readonly feature: string;
	readonly settings: GroupSettings;
	readonly options: GroupStartOptions;
};
/**
 * What group start's validate decided: a new run, or the feature's open run when the start runs again, with the checked
 * spawn of each team that has no job of the first round yet, and the line that says which round the start added.
 */
type GroupStartPlan = {
	readonly root: string;
	readonly run: GroupRun;
	readonly created: boolean;
	readonly spawns: ReadonlyMap<string, Checked<SpawnPlan, SpawnedRecord>>;
	readonly addedLine: string | undefined;
};
/**
 * Starts the group, or goes on with the feature's open one; returns its run. Every check runs in validate, the team
 * spawns' own checks too, before run.json is written; the team jobs follow it as recorded steps (`startTeams`). A new
 * run whose --rounds lacked the final round, or held it alone, says first which round the start added (R-206 Change 6,
 * D-262 (7)). The team jobs' text goes to `out`; `again` is the same command line, which a partial start names in
 * `next`.
 */
export async function startGroup(
	request: GroupStartRequest,
	cwd: string,
	out: CommandText,
	again: string | null = null,
): Promise<GroupRun> {
	const plan = await runOperation<GroupStartPlan, GroupStartPlan>({
		validate: (view) => validateGroupStart(view, request, cwd, out),
		// The group lock: two starts of one feature never write two runs.
		lock: (plan) => ({ folder: `${plan.root}/.limen/groups` }),
		apply: async (plan) => {
			if (plan.created) {
				// The run appears whole: a start that lists the runs outside the group lock, in its validate, sees no
				// folder without its run.json, since `runs` skips the hidden folder until the rename.
				const hidden = `${plan.root}/.limen/groups/.${plan.run.id}`;
				await mkdir(hidden);
				await saveJson(`${hidden}/run.json`, plan.run);
				await atomicRename(hidden, groupPath(plan.run));
			}
			return plan;
		},
		again,
	});
	if (plan.addedLine !== undefined) {
		out.line(plan.addedLine);
	}
	await startTeams(plan, again).catch((error: unknown) => {
		throw stepFailure(error);
	});
	return readRun(plan.root, plan.run.id);
}
/** Every check of a group start, before its first write (T-38 (1)). */
async function validateGroupStart(
	view: StateView,
	request: GroupStartRequest,
	cwd: string,
	out: CommandText,
): Promise<GroupStartPlan> {
	// A job's shell sets these variables and can drop them, so they are a mistake guard, not a boundary (A-029, R-203).
	// The state condition that refuses without them is the project's registered coordinator (`requireCoordinator`),
	// whose check refuses a process in a job's scope (A-033, R-206 Change 3).
	if (transport("LIMEN_GROUP_ID") || transport("LIMEN_JOB") === "1") {
		throw refused(
			"GROUP_COORDINATOR_ONLY",
			`only the project's registered coordinator starts a group: run limen group start in its session, which ${COORDINATOR_START} <project root> starts; a job starts no group`,
		);
	}
	const options = groupStartOptions(request);
	// Deliberately ignore inherited LIMEN_CONTEXT_ROOT for new activation.
	const root = repoRoot(cwd);
	const feature = groupFeature(root, cwd, request.folder);
	await requireCoordinator(root);
	const flags = await groupSettings(options);
	// A finished group still holds its result for the coordinator; only stop or close makes room for a new paid run.
	const open = await view.hold(`the open group run of ${feature}`, async () => {
		const latest = (await runs(root)).filter((run) => run.feature === feature).at(-1);
		return latest && !latest.stopped && !latest.closed ? latest.id : undefined;
	});
	if (open !== undefined) {
		// The same start run again, which GROUP_PARTIAL_START's next names: its run recorded the teams and their routes,
		// which the team jobs take (R-152 Decision 7), so the routes file, which may have changed since, is not read.
		const run = await readRun(root, open);
		checkGroupPacket(root, feature, run.teams);
		const teams = await teamsToStart(run);
		await holdTeamSlots(view, root, teams.size);
		return { root, run, created: false, spawns: await teamSpawns(run, teams, out), addedLine: undefined };
	}
	const settings = { ...flags, ...groupTeams(teamRoutes(root)) };
	checkGroupPacket(root, feature, settings.teams);
	// Only a stopped or closed run is a prior one. An open run in this list was written by another start since the held
	// fact was read, so the re-check of that fact under the lock answers it with STATE_CHANGED (A-127, T-38 (2)).
	await assertPriorRunsEnded(
		root,
		(await runs(root)).filter((run) => run.feature === feature && (run.stopped || run.closed)),
	);
	for (const team of Object.keys(options.teamSelections)) {
		if (!settings.teams.includes(team)) {
			throw usageError("BAD_TEAM_EXTENSION", `--team-extension names ${team}, which is not in the roster`);
		}
	}
	const teamExtensions = await teamExtensionPathsByTeam(settings, options, cwd);
	for (const route of Object.values(settings.routes)) {
		preflightEngine(engineProfile(route.engine), route.model, route.provider);
	}
	const run = newGroupRun(root, { feature, settings, options }, teamExtensions);
	await holdTeamSlots(view, root, run.teams.length);
	const spawns = await teamSpawns(run, new Map(run.teams.map((team) => [team, []])), out);
	return { root, run, created: true, spawns, addedLine: addedLine(settings.added, run.rounds) };
}

/**
 * The start's line of the round `added` that it added to `rounds`: final, which --rounds lacked (R-206 Change 6), or
 * draft before a final that --rounds held alone (D-262 (7)); undefined when it added none.
 */
function addedLine(added: AddedRound | undefined, rounds: readonly string[]): string | undefined {
	const order = rounds.join(" → ");
	if (added === FINAL_ROUND) {
		return `--rounds lacks ${FINAL_ROUND}, the round that writes the group's one result, so Limen added it last: ${order}`;
	}
	if (added === DRAFT_ROUND) {
		return `--rounds holds ${FINAL_ROUND} alone, which synthesizes the results of earlier rounds, so Limen added ${DRAFT_ROUND} before it: ${order}`;
	}
	return undefined;
}
/**
 * A start launches its `teams` team jobs one after another, so it refuses before it writes its run when the jobs that
 * run and its teams together pass the job limit (A-014). The runner reads this check again under the groups lock, not
 * the jobs lock, so a job that another start makes after that can still take a slot while the teams launch: each
 * team's own spawn holds its slot under the jobs lock (`holdJobSlots`), so the limit holds, and the first team that
 * finds no slot free ends in STATE_CHANGED, which ends the start as a partial start (`startTeams`,
 * GROUP_PARTIAL_START, exit 3) with the teams before it running; the same start run again goes on from that team.
 */
async function holdTeamSlots(view: StateView, root: string, teams: number): Promise<void> {
	const what = teams === 1 ? "the team job of this group start" : `the ${teams} team jobs of this group start`;
	await holdJobSlots(view, root, teams, what);
}
/**
 * The first-round members of `team` in `run` whose jobs never ran (`neverRan`): none for a team a start launched,
 * or undefined when the team's newest first-round job has run (or still may), so the team needs no start.
 */
async function toReplace(run: GroupRun, team: string): Promise<readonly string[] | undefined> {
	const members = run.members.filter(
		(member) => member.team === team && member.role === TEAM_ROLE && (member.round ?? 0) === 0,
	);
	const latest = members.at(-1);
	if (latest !== undefined && !(await neverRan(run, latest))) {
		return undefined;
	}
	const given: string[] = [];
	for (const member of members) {
		if (await neverRan(run, member)) {
			given.push(member.id);
		}
	}
	return given;
}
/**
 * The teams of `run` a start still has to launch, each with the members whose slots it takes back: a team with no
 * first-round job, or one whose first-round job never ran because its launch failed after its member was claimed
 * (T-38 (3): the step the record names, which the same start run again continues).
 */
async function teamsToStart(run: GroupRun): Promise<ReadonlyMap<string, readonly string[]>> {
	const teams = new Map<string, readonly string[]>();
	for (const team of run.teams) {
		const replaces = await toReplace(run, team);
		if (replaces !== undefined) {
			teams.set(team, replaces);
		}
	}
	return teams;
}
/** The validate of each team's first-round spawn against `run`, which may not be written yet; a refusal throws. */
async function teamSpawns(
	run: GroupRun,
	teams: ReadonlyMap<string, readonly string[]>,
	out: CommandText,
): Promise<ReadonlyMap<string, Checked<SpawnPlan, SpawnedRecord>>> {
	const spawns = new Map<string, Checked<SpawnPlan, SpawnedRecord>>();
	const ticket = `${run.feature}/ticket.md`;
	for (const [team, replaces] of teams) {
		// The spawn runs the team's job on the team's route, which its run holds (src/job/spawning.ts).
		const request = {
			task: [`Work the ticket as ${team} of the group. Ticket: ${ticket}`],
			label: teamJobLabel(run, team, 0),
		};
		spawns.set(team, await checkedSpawn(request, run.root, out, { team: { run, team, replaces } }));
	}
	return spawns;
}
function groupFeature(root: string, cwd: string, featureArgument: string): string {
	const feature = relative(root, resolve(cwd, featureArgument));
	if (feature.startsWith("..") || !feature.startsWith("spec/features/")) {
		throw usageError(
			"BAD_FEATURE",
			"feature must be inside this repository's spec/features; run limen group start spec/features/active/FEATURE with the group settings",
		);
	}
	return feature;
}
/**
 * The roster and its routes of a new run: `team-1`, `team-2`… in the order of `routes`, the team list of the published
 * routes file, which holds one at least (`teamRoutes`, R-208 Change 2), each team on its route and Pi.
 */
function groupTeams(routes: readonly RoleRoute[]): Pick<GroupSettings, "teams" | "routes"> {
	const named = routes.map((route, index) => [`team-${index + 1}`, { engine: TEAM_ENGINE, ...route }] as const);
	return { teams: named.map(([team]) => team), routes: Object.fromEntries(named) };
}
/**
 * The rounds, allowance and deadline of a start's flags, checked before anything is written; a rerun checks them too,
 * though its run keeps the ones it recorded. The rounds end in the final round, which a start adds when --rounds lacks
 * it, so the group gives one final result (D-254 (2), T-35 (1)), and the final round is never the first, since it
 * synthesizes the results of earlier rounds: a start adds the draft before a final that --rounds holds alone (D-262
 * (7)).
 */
async function groupSettings({ rounds, workers, timeout }: GroupStartOptions): Promise<GroupFlags> {
	const known = await roundNames();
	for (const [index, name] of rounds.entries()) {
		if (!known.includes(name)) {
			throw usageError("BAD_ROUND", `unknown group round ${JSON.stringify(name)}; use rounds from ${known.join(", ")}`);
		}
		if (name === FINAL_ROUND && index !== rounds.length - 1) {
			throw usageError("FINAL_NOT_LAST", "the final round writes the group's one result, so it must be the last round");
		}
	}
	const added = addedRound(rounds);
	if (!/^\d+$/.test(workers) || !Number.isSafeInteger(Number(workers))) {
		throw usageError("BAD_WORKERS", `--workers must be a whole number of workers per team; ${GROUP_START}`);
	}
	const timeoutMs = parseDuration(timeout);
	if (timeoutMs <= WRAP_UP_RESERVE_MS) {
		throw usageError(
			"GROUP_TIMEOUT_SHORT",
			`group timeout must leave a ${WRAP_UP_RESERVE_MS / 1000}-second wrap-up reserve; run limen group start FEATURE with --timeout above ${WRAP_UP_RESERVE_MS / 1000}s`,
		);
	}
	return {
		rounds: withAdded(rounds, added),
		added,
		workersPerTeam: Number(workers),
		timeout: timeoutMs,
	};
}
/**
 * The round a start adds to the checked `rounds`: final when they lack it, since the final round writes the group's
 * one result and a start ends every group with it (T-35 (1)); draft when they are final alone, since the final round
 * synthesizes the results of earlier rounds and a lone final has none (Q-173 settlement 7, D-262 (7)).
 */
function addedRound(rounds: readonly string[]): AddedRound | undefined {
	if (rounds.at(-1) !== FINAL_ROUND) {
		return FINAL_ROUND;
	}
	return rounds.length === 1 ? DRAFT_ROUND : undefined;
}
/**
 * `rounds` with the round `added` in its place: final last, since the group's one result is the final round's, so no
 * round may follow it (T-35 (1)); draft first, since the lone final needs an earlier round's results to synthesize, and
 * the draft is the round each team works alone (Q-173 settlement 7, D-262 (7)).
 */
function withAdded(rounds: readonly string[], added: AddedRound | undefined): string[] {
	if (added === FINAL_ROUND) {
		return [...rounds, FINAL_ROUND];
	}
	return added === DRAFT_ROUND ? [DRAFT_ROUND, ...rounds] : [...rounds];
}
/**
 * The ticket must exist; a brief and approach notes are optional. Each packet file that exists is committed at HEAD,
 * which `limen ticket commit` does for the ticket's whole folder, `group/` included, since the main guard refuses a
 * Limen session's own `git commit` (src/project/main-guard.ts, Q-173 settlement 10).
 */
function checkGroupPacket(root: string, feature: string, teams: readonly string[]): void {
	const ticket = `${feature}/ticket.md`;
	if (!existsSync(`${root}/${ticket}`)) {
		throw refused(
			"GROUP_PACKET_MISSING",
			`group packet is missing ${ticket}; create it, then run limen group start ${feature}`,
		);
	}
	for (const path of [
		ticket,
		`${feature}/group/brief.md`,
		...teams.map((team) => `${feature}/group/teams/${team}.md`),
	]) {
		if (!existsSync(`${root}/${path}`)) {
			continue;
		}
		if (!commitHasFile(root, headCommit(root), path)) {
			throw uncommittedPacket(path, ticket);
		}
	}
}
/**
 * GROUP_PACKET_UNCOMMITTED for the packet file `path` of the ticket `ticket`, with the commit of the ticket's folder by
 * its number in `next`; a folder whose name holds no ticket number has no Limen command that commits it.
 */
function uncommittedPacket(path: string, ticket: string): LimenError {
	const code = ticketNumberOf(ticket);
	if (code === undefined) {
		return refused("GROUP_PACKET_UNCOMMITTED", `group packet ${path} is not committed; commit it before starting`);
	}
	const commit = limenCommand("ticket commit", { positionals: [code] });
	return refused(
		"GROUP_PACKET_UNCOMMITTED",
		`group packet ${path} is not committed; run ${commit} before starting`,
		commit,
	);
}
async function assertPriorRunsEnded(root: string, previous: readonly GroupRun[]): Promise<void> {
	for (const prior of previous) {
		for (const member of prior.members) {
			const live = await memberLive(root, member);
			if (live) {
				throw refused(
					"GROUP_RUN_LIVE",
					`group ${prior.feature} (${prior.id}): ${member.team} ${member.role} (${member.id}) is not over (${live}); run limen group status ${prior.id}`,
					`limen group status ${prior.id}`,
				);
			}
		}
	}
}
async function teamExtensionPathsByTeam(
	settings: GroupSettings,
	options: GroupStartOptions,
	cwd: string,
): Promise<Record<string, string[]>> {
	const teamExtensions: Record<string, string[]> = {};
	for (const team of settings.teams) {
		teamExtensions[team] = await normalizeWorkerExtensions(
			[...options.extensions, ...(options.teamSelections[team] ?? [])],
			cwd,
		);
	}
	return teamExtensions;
}
/**
 * A new run of `feature`, which names no coordinator's session or pane: the group's coordinator is the project's
 * registered one, which the run need not name (R-206 Decision 1).
 */
function newGroupRun(
	root: string,
	{ feature, settings }: GroupActivation,
	teamExtensions: Record<string, string[]>,
): GroupRun {
	return {
		id: randomUUID(),
		root,
		feature,
		startedAt: Date.now(),
		teams: settings.teams,
		routes: settings.routes,
		workersPerTeam: settings.workersPerTeam,
		rounds: settings.rounds,
		round: 0,
		deadline: Date.now() + settings.timeout,
		reserveMs: WRAP_UP_RESERVE_MS,
		stopped: false,
		closed: false,
		members: [],
		teamExtensions,
	};
}
/**
 * The team jobs of a start, in the roster's order, each a recorded step: its member in run.json, which its spawn's apply
 * writes. Under the run's start lock, so a start run again while another still launches waits for it, then starts only
 * the teams still to start (`teamsToStart`): one with no first-round job, or one whose job never ran. A team whose
 * spawn fails is recorded as the run's `startFailure` and ends the start with the class of its failure (T-38 (3)); the
 * same start run again goes on from that team.
 */
async function startTeams(plan: GroupStartPlan, again: string | null): Promise<void> {
	const { root, run } = plan;
	await groupLock(
		`${groupPath(run)}/start`,
		async () => {
			for (const [team, checked] of plan.spawns) {
				// Another start may have launched the team meanwhile; the claim reads the slots taken back once more.
				if (!(await teamsToStart(await readRun(root, run.id))).has(team)) {
					continue;
				}
				try {
					await startChecked(checked);
				} catch (error) {
					const message = failureOf(stepFailure(error)).message;
					const failure = failureOf(
						await cleanedUp(error, () => recordStartFailure(run, { team, message, at: Date.now() })),
					);
					throw new LimenError({
						class: failure.class,
						code: "GROUP_PARTIAL_START",
						message: `group ${run.feature} (${run.id}) started only part of its roster: ${team}: ${failure.message}; run the same limen group start again to start the teams whose jobs did not start`,
						next: again,
						cause: error,
					});
				}
			}
			if ((await readRun(root, run.id)).startFailure !== undefined) {
				await recordStartFailure(run, undefined);
			}
		},
		"wait",
	);
}
/** Writes the start's failed step into run.json under the run's group lock, or removes it once every team started. */
async function recordStartFailure(run: GroupRun, failure: GroupRun["startFailure"]): Promise<void> {
	await groupLock(groupPath(run), async () => {
		const { startFailure: _, ...current } = await readRun(run.root, run.id);
		await saveJson(
			`${groupPath(run)}/run.json`,
			failure === undefined ? current : { ...current, startFailure: failure },
		);
	});
}
/**
 * The group a command acts on: a member's own, from its recorded membership, or the one the coordinator names in
 * `given`. A member's group word is no id, so it is returned for the command to refuse or to read as its text.
 */
export async function selectedGroup(
	given: string | undefined,
	cwd: string,
): Promise<{ identity: GroupIdentity; word?: string }> {
	const explicit = transport("LIMEN_GROUP_ID") ? undefined : given;
	const identity = await groupIdentity(cwd, explicit);
	if (!identity) {
		throw usageError("NO_GROUP", "no group selected; run limen group status GROUP-ID from the project's coordinator");
	}
	return explicit === undefined && given !== undefined ? { identity, word: given } : { identity };
}
/**
 * `limen group status`, an operation of T-38 (R-206 Change 7): its validate selects the group, and refuses a member that
 * gives a group id, since a member's group comes from its own environment (MEMBER_GROUP_ID, a usage error); its apply
 * shares the members' lifecycle events, prints the run, its round, where its result is once it finished, and every
 * member's state, and moves a stuck round on.
 */
export async function showGroupStatus(given: string | undefined, cwd: string, out: CommandText): Promise<void> {
	await runOperation({
		validate: async () => {
			const { identity, word } = await selectedGroup(given, cwd);
			// `group status` takes at most the group id, which the coordinator gives and a member omits.
			if (word !== undefined) {
				const status = limenCommand("group status", {});
				const message = `a member's group comes from its own environment, so group status takes no group id from a member; run ${status}`;
				throw usageError("MEMBER_GROUP_ID", message, status);
			}
			return identity;
		},
		apply: (identity: GroupIdentity) => printGroupStatus(identity, out),
	});
}
/** The steps of `limen group status` for the group of `identity`, its text to `out`. */
async function printGroupStatus(identity: GroupIdentity, out: CommandText): Promise<void> {
	await syncLifecycle(identity.run, "skip");
	const run = await readRun(identity.run.root, identity.run.id);
	const members = await Promise.all(
		run.members.map(async (member) => ({
			...member,
			state: (await readRecord(`${run.root}/.limen/jobs/${member.id}`))?.state ?? "no job record yet",
		})),
	);
	const round = run.rounds[run.round] ?? "";
	out.line(`Group ${run.feature} (${run.id})`);
	out.line(
		run.finishedAt
			? `Finished after round ${run.round + 1} of ${run.rounds.length} (${round}) · result: ${groupPath(run)}/result.md`
			: `Round ${run.round + 1} of ${run.rounds.length}: ${round} · deadline ${new Date(run.deadline).toLocaleString()} · ${Math.max(0, Math.ceil((run.deadline - Date.now()) / 60_000))} minutes left`,
	);
	out.line(`Stopped: ${run.stopped ? "yes" : "no"} · Closed: ${run.closed ? "yes" : "no"}`);
	if (run.startFailure) {
		const { team, message } = run.startFailure;
		out.line(`Start: ${team} did not start: ${message}; run the same limen group start again to start it`);
	}
	for (const member of members) {
		const place =
			member.role === TEAM_ROLE ? `round ${(member.round ?? 0) + 1} ${run.rounds[member.round ?? 0]}` : "worker";
		out.line(`${member.team} ${place} (${member.id}): ${member.state}`);
	}
	if (!run.finishedAt && !run.stopped) {
		// A round whose last finish could not start the next one moves on here. That start is a side step of a status,
		// which a failed start does not make false, so its failure is printed and the status goes on.
		const printedFailure: SideFailureSink = {
			add: ({ error }) =>
				out.diagnostic(
					`the group's next round could not start: ${error instanceof Error ? error.message : String(error)}`,
				),
		};
		await bestEffort(printedFailure, "the group's next round", () => startGroupAdvance(run));
	}
}
/**
 * `limen group share`: a finding for every other team, or for the one `team` names, through the share's operation of
 * T-38 (`shareOperation`), whose validate selects the group; returns the event's id. A member names no group, so its
 * first word belongs to the finding. `again` is the share's own command line, the `next` of a STATE_CHANGED.
 */
export async function shareFinding(
	given: string | undefined,
	words: readonly string[],
	team: string | undefined,
	cwd: string,
	again: string | null = null,
): Promise<string> {
	const author = async () => {
		const { identity, word } = await selectedGroup(given, cwd);
		return { identity, text: [...(word === undefined ? [] : [word]), ...words].join(" ") };
	};
	return (await runOperation(shareOperation(author, team, "finding", again))).id;
}
/** The group the coordinator names for `command`; a member is refused with GROUP_COORDINATOR_ONLY. */
export async function coordinatorGroup(
	given: string | undefined,
	cwd: string,
	command: string,
): Promise<GroupIdentity> {
	const { identity } = await selectedGroup(given, cwd);
	// A member is known by its group variables (`groupIdentity`), a mistake guard, not a boundary (A-029). The state
	// condition that refuses without them is the project's registered coordinator: a caller that names the group passes
	// as its coordinator only as that one, whose check refuses a process in a job's scope (A-033, R-206 Change 3).
	if (identity.member) {
		throw refused(
			"GROUP_COORDINATOR_ONLY",
			`only the project's registered coordinator may ${command}; run limen group status to inspect your group's members`,
			"limen group status",
		);
	}
	return identity;
}
/**
 * `limen group stop`, an operation of T-38: its validate refuses a caller that is not the coordinator, and its apply
 * sets the run's stopped flag under the group lock, which blocks new launches. Then its idempotent steps: the launch
 * lock drains, each reserved slot ends, each live member stops, and `stop-report.json` names what did not. A member it
 * could not confirm stopped is no refusal: the stop fails with the class of that member's cause (`incompleteStop`).
 * Each member's stop line goes to `out`.
 */
export async function stopGroup(given: string | undefined, cwd: string, out: CommandText): Promise<void> {
	const stopped = await runOperation({
		validate: async () => (await coordinatorGroup(given, cwd, "stop the group")).run,
		lock: (run: GroupRun) => ({ folder: groupPath(run) }),
		apply: async (planned: GroupRun) => {
			const run = await readRun(planned.root, planned.id);
			run.stopped = true;
			await saveJson(`${groupPath(run)}/run.json`, run);
			return run;
		},
	});
	const { run, failures } = await stopMembers(stopped, out).catch((error: unknown) => {
		throw stepFailure(error);
	});
	if (failures.length) {
		throw incompleteStop(run, failures);
	}
	out.line("group stopped; recovery work and unread events retained until close");
}
/**
 * A member a stop could not confirm stopped: its line in `stop-report.json`, the class T-02 gives its cause, and, for
 * a cause that no stop changes, what the owner runs first.
 */
export type MemberFailure = {
	readonly line: string;
	/** `transient` while the same stop run again can still stop the member; otherwise its cause's class. */
	readonly class: FailureClass;
	readonly remedy?: { readonly next: string; readonly text: string };
};
/**
 * The failure of a stop that could not confirm every member stopped, after its first write (T-38 (3)). While the same
 * stop run again can still stop each member, it is transient with that stop in `next`, which a timer retries (T-02).
 * Otherwise a rerun ends the same way, so it takes the class of the first cause no rerun changes, which rings at once,
 * and `next` names what the owner runs: the cause's remedy, or the same stop once the cause is fixed.
 */
export function incompleteStop(run: Pick<GroupRun, "id" | "feature">, failures: readonly MemberFailure[]): LimenError {
	const again = `limen group stop ${run.id}`;
	const lines = failures.map(({ line }) => line).join("\n");
	const lasting = failures.find((failure) => failure.class !== "transient");
	if (lasting === undefined) {
		return new LimenError({
			class: "transient",
			code: "GROUP_STOP_INCOMPLETE",
			message: `group ${run.feature} (${run.id}) blocked new launches but some jobs could not be stopped:\n${lines}\nRun limen group status ${run.id}, then ${again} again`,
			next: again,
		});
	}
	const remedy = lasting.remedy?.text ?? "Fix the cause above";
	return new LimenError({
		class: lasting.class,
		code: "GROUP_STOP_INCOMPLETE",
		message: `group ${run.feature} (${run.id}) blocked new launches but some jobs could not be stopped, and the same stop run again ends the same way:\n${lines}\n${remedy}, then run ${again} again`,
		next: lasting.remedy?.next ?? again,
	});
}
/**
 * The steps of a stop after its stopped flag, each one idempotent: the launch lock drains, then each member's reserved
 * slot ends and each live member stops, and `stop-report.json` names those it could not confirm stopped.
 */
async function stopMembers(
	stopped: GroupRun,
	out: CommandText,
): Promise<{ readonly run: GroupRun; readonly failures: readonly MemberFailure[] }> {
	const run = await groupLock(`${groupPath(stopped)}/launch`, () => readRun(stopped.root, stopped.id), "wait");
	const failures: MemberFailure[] = [];
	for (const member of run.members) {
		await stopReservedSlot(run, member);
		const failure = await stopMemberJob(run, member, out);
		if (failure) {
			failures.push(failure);
		}
	}
	await saveJson(`${groupPath(run)}/stop-report.json`, { at: Date.now(), failures: failures.map(({ line }) => line) });
	return { run, failures };
}
/**
 * The launch lock has drained: a reserved slot whose job never started cannot launch later. A slot without a record
 * gets one, stopped, in a folder the transition makes, with no task or log; a created job that never ran stops.
 */
async function stopReservedSlot(run: GroupRun, member: GroupMember): Promise<void> {
	await transition(`${run.root}/.limen/jobs/${member.id}`, {
		from: ["absent", "starting"],
		to: "stopped",
		set: (record) => ({ group: record.group ?? run.id, team: record.team ?? member.team }),
	});
}
/**
 * The stop of one member job, with the member's id, the reason and the project's root: `stopJob` in Limen's own calls.
 * The tests' injection point (D-029), since no state of the files makes `stopJob` end transiently there with no wait;
 * no setting chooses it (T-03).
 */
export type MemberStop = (id: string, reason: string, root: string) => Promise<string>;
/** How long `group stop` waits for each member it stopped to end, on the process's clock (R-266). */
const MEMBER_END_MS = 6_000;
/** The pause between two reads of a stopped member, in real time: a member's end raises no event here. */
const MEMBER_POLL_MS = 100;

/**
 * Stops a live member job and waits up to 6 s on `clock` for it to end (src/clock.ts). Returns why it is not confirmed
 * stopped: a member still live after the wait may end yet, and the same stop run again stops or checks it again, so
 * that failure is transient; a stop that failed, or a wait whose clock failed, has the class of its cause
 * (`stopCause`).
 */
export async function stopMemberJob(
	run: Pick<GroupRun, "root">,
	member: GroupMember,
	out: CommandText,
	stop: MemberStop = stopJob,
	clock: Clock = processClock(),
): Promise<MemberFailure | undefined> {
	if (!(await memberLive(run.root, member))) {
		return;
	}
	const name = `${member.team} ${member.role} (${member.id})`;
	try {
		out.line(await stop(member.id, "group stopped by the coordinator", run.root));
		let live: string | undefined;
		await heldWithin(clock, MEMBER_END_MS, MEMBER_POLL_MS, async () => {
			live = await memberLive(run.root, member);
			return live === undefined;
		});
		return live ? { line: `${name}: not confirmed stopped (${live})`, class: "transient" } : undefined;
	} catch (error) {
		// The failure is kept, not lost: it is the member's line in stop-report.json and the class of the stop's own
		// failure (`incompleteStop`), so one member's failed stop never keeps the stop from the members after it.
		return { line: `${name}: ${error instanceof Error ? error.message : String(error)}`, ...stopCause(error) };
	}
}
/**
 * The class T-02 gives the cause of a member stop that failed, and its remedy. A running record with no pid names no
 * process, so every stop refuses it (JOB_NO_PID, src/job/stopping.ts): that is the seat's state, which `limen seat
 * sweep` ends, since it ends a running job whose process is unknown (A-056). Any other failure keeps the class a step's
 * failure has (`stepFailure`), so a refusal there is the internal REFUSED_AFTER_VALIDATE.
 */
function stopCause(error: unknown): Pick<MemberFailure, "class" | "remedy"> {
	if (error instanceof LimenError && error.code === "JOB_NO_PID") {
		const text = "No stop can signal a job whose record names no process; limen seat sweep ends such a job";
		return { class: "environment", remedy: { next: "limen seat sweep", text } };
	}
	return { class: failureOf(stepFailure(error)).class };
}
/**
 * `limen group close`: marks the run closed once every member job is over and no member worktree holds uncommitted Git
 * work, through the close's operation of T-38 (`closeOperation`). A member whose worktree is gone or is no Git checkout
 * has none; close names that folder, and prune removes it afterwards. A run that records the land job of its final
 * result gets a line with that job's state (R-205). `again` is the close's own command line.
 */
export async function closeGroup(
	given: string | undefined,
	cwd: string,
	out: CommandText,
	again: string | null = null,
): Promise<void> {
	const { lost, landLine } = await runOperation(closeOperation(given, cwd, again));
	for (const line of lost) {
		out.line(line);
	}
	if (landLine !== undefined) {
		out.line(landLine);
	}
	out.line("group closed; clean member paths released for ordinary pruning");
}

/** What close's validate decided: the group, and the line of each member folder that is no Git checkout. */
type ClosePlan = { readonly run: GroupRun; readonly lost: readonly string[] };
/** What a close wrote and prints: the lines of `ClosePlan`, and the land job's line, none for a run with no land job. */
type Closed = { readonly lost: readonly string[]; readonly landLine: string | undefined };
/** A member's worktree as close's validate found it, with no uncommitted work: a Git checkout, or none. */
type MemberTree = { readonly tree: string; readonly state: "clean" | "none" };

/**
 * `limen group close` as an operation of T-38 (src/operation.ts). Its validate refuses a caller that is not the
 * coordinator (GROUP_COORDINATOR_ONLY), and holds the run's members and, for each, that its job is over (GROUP_RUN_LIVE,
 * with the group's stop in `next`) and that its worktree holds no uncommitted work (GROUP_MEMBER_UNCOMMITTED). Its apply
 * runs under the group's launch lock, which every launch of a member takes, so it reads each of those facts again there:
 * a member launched or a worktree changed after validate ends the close in STATE_CHANGED, and nothing is closed over it.
 */
export function closeOperation(
	given: string | undefined,
	cwd: string,
	again: string | null = null,
): Operation<ClosePlan, Closed> {
	return {
		validate: async (view) => {
			const { run } = await coordinatorGroup(given, cwd, "close the group");
			const members = await view.hold(
				`the members of group ${run.feature} (${run.id})`,
				async () => (await readRun(run.root, run.id)).members,
			);
			const folders = new Map<string, string>();
			for (const member of members) {
				const name = `${member.team} ${member.role} (${member.id})`;
				const { tree, state } = await view.hold(name, () => closableMember(view, run, member, name));
				if (state === "none" && view.exists(tree) && !folders.has(tree)) {
					folders.set(tree, `${name}: ${tree} is no Git checkout, so it holds no Git work; prune removes it`);
				}
			}
			return { run, lost: [...folders.values()] };
		},
		lock: ({ run }) => ({ folder: `${groupPath(run)}/launch` }),
		apply: async ({ run, lost }) => ({ lost, landLine: await writeClosed(run) }),
		again,
	};
}

/**
 * The worktree of the member `member`, named `name`, of `run`, read now, once its job is over and the worktree holds no
 * uncommitted work: GROUP_RUN_LIVE for a member that is not over, GROUP_MEMBER_UNCOMMITTED for uncommitted work.
 */
async function closableMember(view: StateView, run: GroupRun, member: GroupMember, name: string): Promise<MemberTree> {
	const of = `cannot close group ${run.feature} (${run.id})`;
	const live = await memberLive(run.root, member);
	if (live) {
		const stop = limenCommand("group stop", { positionals: [run.id] });
		throw refused("GROUP_RUN_LIVE", `${of}: ${name} is not over (${live}); run ${stop}`, stop);
	}
	const tree = (await view.record(`${run.root}/.limen/jobs/${member.id}`))?.worktree ?? "";
	const state = tree ? worktreeState(tree) : "none";
	if (state === "dirty") {
		throw refused(
			"GROUP_MEMBER_UNCOMMITTED",
			`${of}: ${name} has uncommitted work in ${tree}; run git -C ${JSON.stringify(tree)} status --short before committing or recovering that work`,
		);
	}
	return { tree, state };
}

/**
 * The write of a close, after its re-check under the launch lock: the run closed and stopped under its group lock,
 * which every writer of run.json takes, keeping every other field as the lock finds it. The land job is no member, so it
 * never holds a close back; its line is read before the write, so no failure after the write comes from it (R-205
 * Decision 7). Returns that line, none for a run with no land job.
 */
async function writeClosed(planned: GroupRun): Promise<string | undefined> {
	return groupLock(groupPath(planned), async () => {
		const run = await readRun(planned.root, planned.id);
		const landLine = run.landJob === undefined ? undefined : await landJobLine(run.root, run.landJob);
		await saveJson(`${groupPath(run)}/run.json`, { ...run, closed: true, stopped: true });
		return landLine;
	});
}
/**
 * The line of `limen group close` for the land job `id` of the project at `root` (R-205 Change 4): its state, `landed`
 * with the commit once its land merged it, or that `.limen/jobs/` holds no record of it, as once the seat sweep's daily
 * retire moved it to the archive. A record that the read refuses, damaged (BAD_DATA) or an older Limen's
 * (NOT_MIGRATED), gives the refusal's code on the line, since the land job is no member and its record decides nothing
 * of the close (R-205 Decision 7); a failure of the file system to open it is no reading of the record and goes on.
 */
async function landJobLine(root: string, id: string): Promise<string> {
	const line = (state: string) => `land job ${id} of the final result: ${state}`;
	const record = await recordOrDamage(`${root}/.limen/jobs/${id}`);
	if (record instanceof LimenError) {
		return line(`its record in .limen/jobs/ cannot be read (${record.code})`);
	}
	const state = record?.landed ? `landed in ${record.landed.sha.slice(0, 12)}` : record?.state;
	return line(state ?? "no record in .limen/jobs/");
}
