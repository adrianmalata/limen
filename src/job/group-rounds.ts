// The rounds of a group (T-26 (2)): each round continues every team's job with the others' results, and the end of the
// last one writes the group's result and leaves the group's coordinator, the project's registered one, the project's
// wake `group` (src/project/project-wake.ts), the one message the coordinator hears of the group (A-080, R-206 Change
// 2). The final round's continuation holds the synthesis rule after its instruction, and every other round's ends with
// its round line (D-262 (3) and (7)). A round's result but the final one's names the findings its job left unread
// (R-221). `limen group advance` runs it on the runner of T-38, and group start names the first round's jobs.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { atomicWrite } from "../atomic-write.ts";
import { limitValue } from "../limit-registry.ts";
import { runOperation } from "../operation.ts";
import type { CommandText } from "../outcome.ts";
import { limenCommand } from "../parser.ts";
import { leaveProjectWake } from "../project/project-wake.ts";
import { synthesisRule } from "../runtime/context-message.ts";
import { ownerState } from "../runtime/liveness.ts";
import { TICKET_FORM } from "../spec/ticket-number.ts";
import { startContinue } from "./continuation.ts";
import { escapedJson, type GroupEvent, groupEvents, unreadFindings } from "./group-events.ts";
import { memberPlace, roundEnd, roundInstruction, routeName } from "./group-packet.ts";
import {
	FINAL_ROUND,
	finalJob,
	type GroupMember,
	type GroupRun,
	groupLock,
	groupPath,
	readRun,
	roundFolder,
	roundJobs,
	roundResultText,
	saveJson,
	teamRoute,
} from "./group-registry.ts";
import { isTerminal } from "./job.ts";
import { type JobRecord, readRecord, TEAM_ROLE, textFile } from "./record.ts";

/**
 * The line of a round's continuation before the earlier rounds' results it names (`roundPrompt`); the budget test of a
 * member's fixed text measures it (T-09, R-086).
 */
export const RESULTS_HEADING = "Team results (read them; check claims against the code):";

/**
 * `F1048 team-1 gpt-6.1-sol · draft`: the feature, by the one ticket number of src/spec/ticket-number.ts, the team, its
 * model and the round; the group module's own label form, which a group start and a round give their spawn (R-077).
 */
export function teamJobLabel(run: GroupRun, team: string, round: number): string {
	const featureName = run.feature.split("/").at(-1) ?? run.feature;
	const feature = new RegExp(`^${TICKET_FORM}`, "i").exec(featureName)?.[0]?.toUpperCase() ?? featureName;
	return `${feature} ${team} ${teamRoute(run, team).model} · ${run.rounds[round]}`;
}
const memberDir = (run: GroupRun, member: GroupMember): string => `${run.root}/.limen/jobs/${member.id}`;
/** The member job's record. */
const memberRecord = (run: GroupRun, member: GroupMember): Promise<JobRecord | undefined> =>
	readRecord(memberDir(run, member));
/** The state of the member job's record; "" without one. */
const memberState = async (run: GroupRun, member: GroupMember): Promise<string> =>
	(await memberRecord(run, member))?.state ?? "";
/** A content file of the member job: its final message or its log. */
const jobText = (run: GroupRun, member: GroupMember, file: "result" | "log"): Promise<string> =>
	textFile(`${memberDir(run, member)}/${file}`);
const lastJob = (run: GroupRun, round: number, team: string): GroupMember | undefined =>
	roundJobs(run, round).findLast((member) => member.team === team);

/** Who works a round: every team first, then each team whose last round ended done; the final round only the first. */
async function roundTeams(run: GroupRun, round: number): Promise<string[]> {
	if (round === 0) {
		return run.teams;
	}
	const done: string[] = [];
	for (const team of run.teams) {
		const job = lastJob(run, round - 1, team);
		if (job && (await memberState(run, job)) === "done") {
			done.push(team);
		}
	}
	return run.rounds[round] === FINAL_ROUND ? done.slice(0, 1) : done;
}

/**
 * Starts the next round once every team of the current round has ended, and after the last one finishes the group once.
 * Any process may call it: each finished team job starts one, and the launch lock makes the steps happen once. An
 * operation of T-38 (R-206 Change 7): its validate reads the run, so an id that names none refuses before anything is
 * written, and its apply holds no fact of the validate's, since each pass reads the run again under the launch lock.
 * The text of the rounds' starts goes to `out`.
 */
export async function advanceGroup(root: string, id: string, out: CommandText): Promise<void> {
	await runOperation({
		validate: () => readRun(root, id),
		apply: async (run: GroupRun) => {
			await ownersExited(run);
			await groupLock(
				`${groupPath(run)}/launch`,
				async () => {
					while (await advanceOnce(root, id, out)) {
						// A round whose every launch failed has already ended; the next pass moves past it.
					}
				},
				"wait",
			);
		},
	});
}
const OWNER_EXIT_MS = 30_000;
/**
 * A job's finish runs in the process that ran it, which its record names; give each ended job of the round half a
 * minute to exit, unlocked.
 */
async function ownersExited(run: GroupRun): Promise<void> {
	const until = Date.now() + OWNER_EXIT_MS;
	for (const member of roundJobs(run, run.round)) {
		const record = await memberRecord(run, member);
		if (!(record && isTerminal(record.state))) {
			continue;
		}
		while (Date.now() < until && (await ownerState(record.identity)) === "alive") {
			await delay(200);
		}
	}
}
async function advanceOnce(root: string, id: string, out: CommandText): Promise<boolean> {
	const run = await readRun(root, id);
	if (!run.routes || run.stopped || run.closed) {
		return false;
	}
	if (run.finishedAt !== undefined) {
		// The wake is the finish's last step (T-38 (3)): an advance after a finish whose wake was not left leaves it.
		await leaveProjectWake(run.root, "group", run.id);
		return false;
	}
	const teams = await roundTeams(run, run.round);
	for (const team of teams) {
		const job = lastJob(run, run.round, team);
		// No job and no recorded launch failure: the launch has not happened yet.
		if (job ? !isTerminal(await memberState(run, job)) : !existsSync(`${roundFolder(run, run.round)}/${team}.md`)) {
			return false;
		}
	}
	await saveRoundResults(run, teams);
	const next = run.round + 1;
	const nextTeams =
		next < run.rounds.length && Date.now() < run.deadline - run.reserveMs ? await roundTeams(run, next) : [];
	if (!nextTeams.length) {
		await finishGroup(run);
		return false;
	}
	await mkdir(roundFolder(run, next), { recursive: true });
	for (const team of nextTeams) {
		await startRound(run, team, next, out);
	}
	await groupLock(groupPath(run), async () => {
		const current = await readRun(root, id);
		current.round = next;
		await saveJson(`${groupPath(run)}/run.json`, current);
	});
	return true;
}
/**
 * Each team's final message for the round, or Limen's placeholder for none, in one folder the next round reads, then
 * the findings its job left unread (R-221, trap 2). The final round's result is the group's synthesis, which the group's
 * wake reads (src/project/project-wake.ts), so it holds the final message alone, and the group's result lists every
 * finding the teams shared (R-221 Decision 2).
 */
async function saveRoundResults(run: GroupRun, teams: readonly string[]): Promise<void> {
	await mkdir(roundFolder(run, run.round), { recursive: true });
	const final = run.rounds[run.round] === FINAL_ROUND;
	for (const team of teams) {
		const job = lastJob(run, run.round, team);
		if (!job) {
			continue;
		}
		const result = await jobText(run, job, "result");
		const state = await memberState(run, job);
		const reason = state === "done" ? "" : await endReason(run, job);
		const unread = final ? [] : await unreadLines(run, job);
		const text = `${roundResultText(result, state, reason)}${unread.map((line) => `${line}\n`).join("")}`;
		await atomicWrite(`${roundFolder(run, run.round)}/${team}.md`, text);
	}
}
/**
 * The lines of the findings the team's job `job` did not read, under Limen's line with their count, as the group's
 * result writes its findings (`findingLine`); none when it read every finding for it.
 */
async function unreadLines(run: GroupRun, job: GroupMember): Promise<string[]> {
	const unread = await unreadFindings({ run, member: job, recipient: job.id });
	if (unread.length === 0) {
		return [];
	}
	const heading = `Findings ${job.team}'s job did not read (${unread.length}), each team, job and text a JSON string:`;
	return [heading, ...unread.map(findingLine)];
}
/** What ended a job that did not end done: its last failed or stopped log line, else its engine's stop reason. */
async function endReason(run: GroupRun, member: GroupMember): Promise<string> {
	const terminal = /^\[limen [^\]]*\] (failed|stopped): /;
	const ended = (await jobText(run, member, "log")).split("\n").findLast((line) => terminal.test(line));
	return ended?.replace(terminal, "") || ((await memberRecord(run, member))?.stopReason ?? "");
}
/**
 * Continues the team's last job in its own session and worktree, on the route it recorded, its team's, or records why
 * it could not. The continuation's fixed text is the team member's place and the round's whole instruction, which its
 * task holds, from the same functions, so the fixed-text hook gives this round again after a compaction, not the round
 * its parent's fixed text holds (R-220 Decision 1).
 */
async function startRound(run: GroupRun, team: string, round: number, out: CommandText): Promise<void> {
	const parent = lastJob(run, round - 1, team);
	if (!parent || lastJob(run, round, team)) {
		return;
	}
	try {
		const prompt = await roundPrompt(run, team, round);
		await startContinue(
			{
				query: parent.id,
				instruction: [prompt],
				label: teamJobLabel(run, team, round),
				fixed: `${await memberPlace(run, team, TEAM_ROLE)}\n\n${prompt}`,
			},
			run.root,
			out,
			round,
		);
	} catch (error) {
		// Any error, a defect's too, is this team's round file, so the other teams' rounds still start and the defect
		// shows there with its words (R-255 Decision 1).
		await atomicWrite(
			`${roundFolder(run, round)}/${team}.md`,
			`(round not started: ${error instanceof Error ? error.message : String(error)})\n`,
		);
	}
}
/**
 * The round's instruction and where every team's results are; the final round reads every round. The final round's
 * instruction is followed by the synthesis rule, the one place a group's synthesis is written, and every other round
 * ends with its round line (`roundEnd`, D-262 (3) and (7)).
 */
async function roundPrompt(run: GroupRun, team: string, round: number): Promise<string> {
	const final = run.rounds[round] === FINAL_ROUND;
	const lines = [await roundInstruction(run, round), "", ...(final ? [synthesisRule(), ""] : [])];
	lines.push(RESULTS_HEADING);
	for (let earlier = final ? 0 : round - 1; earlier < round; earlier += 1) {
		lines.push(`Round ${earlier + 1} (${run.rounds[earlier]}):`);
		for (const peer of run.teams) {
			const path = `${roundFolder(run, earlier)}/${peer}.md`;
			const job = lastJob(run, earlier, peer);
			if (!existsSync(path) || !job) {
				continue;
			}
			const owner = peer === team ? "yours" : routeName(teamRoute(run, peer));
			const record = await memberRecord(run, job);
			lines.push(`- ${peer} (${owner}): ${path}; branch ${record?.branch ?? ""}; worktree ${record?.worktree ?? ""}`);
		}
	}
	lines.push(...roundEnd(run, round));
	return lines.join("\n");
}

/**
 * Finishes the group in three steps (T-38 (3)): its result in `result.md`, then the run marked finished, then the
 * coordinator's wake, the project's wake `group` keyed by the run's id, whose header the coordinator's hook computes at
 * delivery from the run's file, its final job's record and the final result alone (R-206 Change 1, Decision 6), so it
 * carries no text a team wrote (A-008). The coordinator hears the group by that wake alone (A-080); an advance run
 * again after the second step leaves the wake (`advanceOnce`).
 */
async function finishGroup(run: GroupRun): Promise<void> {
	await atomicWrite(`${groupPath(run)}/result.md`, `${await groupResult(run)}\n`);
	await groupLock(groupPath(run), async () => {
		const current = await readRun(run.root, run.id);
		current.finishedAt = Date.now();
		await saveJson(`${groupPath(run)}/run.json`, current);
	});
	await leaveProjectWake(run.root, "group", run.id);
}
/**
 * The group's result, which the coordinator reads with a read command once the wake names its group (R-206 Change 2):
 * the rounds, the final result whole, each team's end, the findings the teams shared, which the coordinator did not
 * hear while the group ran (A-080), the folder of every round's results, and the next step.
 */
async function groupResult(run: GroupRun): Promise<string> {
	const last = run.round;
	const lines = [
		`Group ${run.feature} (${run.id}) finished round ${last + 1} of ${run.rounds.length} (${run.rounds.join(" → ")}).`,
	];
	// The coordinator decides from the teams' own words: each final message of the last round goes whole, never cut.
	const final = finalJob(run);
	if (!final) {
		lines.push(`Results of round ${last + 1} (${run.rounds[last]}), one file per team: ${roundFolder(run, last)}/`);
	}
	const ended = final ? [final] : run.teams.flatMap((team) => lastJob(run, last, team) ?? []);
	for (const job of ended) {
		const path = `${roundFolder(run, last)}/${job.team}.md`;
		const result = await jobText(run, job, "result");
		const route = routeName(teamRoute(run, job.team));
		lines.push(`${final ? "Final result" : "Result"} (${job.team}, ${route}): ${path}`, ...(result ? [result] : []));
	}
	lines.push("Teams:");
	for (const team of run.teams) {
		const job = run.members.findLast((member) => member.team === team && member.role === TEAM_ROLE);
		const record = job ? await memberRecord(run, job) : undefined;
		const state = job ? (record?.state ?? "") : "not started";
		const branch = record?.branch ?? "";
		// A team that did not finish reaches the coordinator once, here, with its reason.
		const reason = job && state !== "done" ? ((await endReason(run, job)).split("\n")[0] ?? "") : "";
		const ended = teamEnding(state, (job?.round ?? 0) + 1, reason);
		lines.push(`- ${team} · ${routeName(teamRoute(run, team))} · ${ended}${branch ? ` · ${branch}` : ""}`);
	}
	lines.push(...(await findingLines(run)), `All round results: ${groupPath(run)}/rounds/`, nextLine(run, final));
	return lines.join("\n");
}
/**
 * The lines of the findings the teams shared, which the coordinator did not hear while the group ran (A-080, R-206
 * Change 2): one line each (`findingLine`); one line when no team shared one.
 */
async function findingLines(run: GroupRun): Promise<string[]> {
	const findings = (await groupEvents(run)).filter((event) => event.kind === "finding");
	if (findings.length === 0) {
		return ["Findings the teams shared: none"];
	}
	return [
		`Findings the teams shared (${findings.length}), each team, job and text a JSON string:`,
		...findings.map(findingLine),
	];
}
/**
 * A finding's line in a result: its team, its job and its text, each one JSON string, since a job can write an event
 * file, so that no field a job wrote starts a line of the result (A-069, R-206 Decision 9).
 */
function findingLine(event: GroupEvent): string {
	return `- ${escapedJson(event.team)} (${escapedJson(event.author)}): ${escapedJson(event.text)}`;
}
/**
 * The result's last line: the land of the final result by its own step, `limen group land` (R-185 OP 3, R-205), then
 * the close; for a run with no final result, which nothing lands, the close alone.
 */
function nextLine(run: GroupRun, final: GroupMember | undefined): string {
	const close = limenCommand("group close", { positionals: [run.id] });
	if (final === undefined) {
		return `Next: the group has no final result to land; read each team's result, then run ${close}.`;
	}
	const land = limenCommand("group land", { positionals: [run.id] });
	return `Next: settle the final result's open divergences, run ${land} to make a job at its tip, which review and limen land take as any job, then run ${close}.`;
}
/**
 * How a team's last job ended in the group's result: its `state` after the round `round`, counted from 1, and the
 * start of the `reason` it did not finish, so the coordinator's one line per team stays bounded (A-075, T-10).
 */
export function teamEnding(state: string, round: number, reason: string): string {
	return `${state} after round ${round}${reason ? ` (${reason.slice(0, limitValue("team-reason-characters"))})` : ""}`;
}
