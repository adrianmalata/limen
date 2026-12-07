// The rounds of a group (T-26 (2)): each round continues every team's job with the others' results, and the last one
// tells the lead the group's result once. `limen group advance` runs it, and group start names the first round's jobs.
import { existsSync } from "node:fs";
import { mkdir } from "node:fs/promises";
import { setTimeout as delay } from "node:timers/promises";
import { atomicWrite } from "../atomic-write.ts";
import { herdrPrompt } from "../integrations/coordinator-wake.ts";
import { herdrBinary } from "../integrations/herdr.ts";
import { limitValue } from "../limit-registry.ts";
import type { CommandText } from "../outcome.ts";
import { ownerState } from "../runtime/liveness.ts";
import { TICKET_FORM } from "../spec/ticket-number.ts";
import { startContinue } from "./continuation.ts";
import {
	type GroupMember,
	type GroupRun,
	groupLock,
	groupPath,
	leadHookLive,
	readRun,
	roundJobs,
	saveJson,
	teamRoute,
} from "./group-cabinet.ts";
import { shareResult } from "./group-events.ts";
import { roundInstruction, routeName } from "./group-packet.ts";
import { isTerminal } from "./job.ts";
import { type JobRecord, readRecord, textFile } from "./record.ts";

const PROMPT_MS = 15_000;

/**
 * `F1048 team-1 gpt-6.1-sol · draft`: the feature, by the one ticket number of src/spec/ticket-number.ts, the team, its
 * model and the round; the group module's own label form, which a group start and a round give their spawn (R-077).
 */
export function teamJobLabel(run: GroupRun, team: string, round: number): string {
	const featureName = run.feature.split("/").at(-1) ?? run.feature;
	const feature = new RegExp(`^${TICKET_FORM}`, "i").exec(featureName)?.[0]?.toUpperCase() ?? featureName;
	return `${feature} ${team} ${teamRoute(run, team).model} · ${run.rounds[round]}`;
}
const roundFolder = (run: GroupRun, round: number): string =>
	`${groupPath(run)}/rounds/${round + 1}-${run.rounds[round]}`;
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
	return run.rounds[round] === "final" ? done.slice(0, 1) : done;
}

/**
 * Starts the next round once every team of the current round has ended, and tells the lead the result once after the
 * last. Any process may call it: each finished team job starts one, and the launch lock makes the steps happen once.
 * The text of the rounds' starts goes to `out`.
 */
export async function advanceGroup(root: string, id: string, out: CommandText): Promise<void> {
	await ownersExited(await readRun(root, id));
	await groupLock(
		`${root}/.limen/groups/${id}/launch`,
		async () => {
			while (await advanceOnce(root, id, out)) {
				// A round whose every launch failed has already ended; the next pass moves past it.
			}
		},
		"wait",
	);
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
	if (!run.routes || run.stopped || run.closed || run.finishedAt) {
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
/** Each team's final message for the round, in one folder the next round reads. */
async function saveRoundResults(run: GroupRun, teams: readonly string[]): Promise<void> {
	await mkdir(roundFolder(run, run.round), { recursive: true });
	for (const team of teams) {
		const job = lastJob(run, run.round, team);
		if (!job) {
			continue;
		}
		const result = await jobText(run, job, "result");
		const state = await memberState(run, job);
		const reason = state === "done" ? "" : await endReason(run, job);
		await atomicWrite(
			`${roundFolder(run, run.round)}/${team}.md`,
			`${result || `(no final message; the job ended ${state || "without a state"}${reason ? `: ${reason}` : ""})`}\n`,
		);
	}
}
/** What ended a job that did not end done: its last failed or stopped log line, else its engine's stop reason. */
async function endReason(run: GroupRun, member: GroupMember): Promise<string> {
	const terminal = /^\[limen [^\]]*\] (failed|stopped): /;
	const ended = (await jobText(run, member, "log")).split("\n").findLast((line) => terminal.test(line));
	return ended?.replace(terminal, "") || ((await memberRecord(run, member))?.stopReason ?? "");
}
/**
 * Continues the team's last job in its own session and worktree, on the route it recorded, its team's, or records why
 * it could not.
 */
async function startRound(run: GroupRun, team: string, round: number, out: CommandText): Promise<void> {
	const parent = lastJob(run, round - 1, team);
	if (!parent || lastJob(run, round, team)) {
		return;
	}
	try {
		await startContinue(
			{
				query: parent.id,
				instruction: [await roundPrompt(run, team, round)],
				label: teamJobLabel(run, team, round),
			},
			run.root,
			out,
			round,
		);
	} catch (error) {
		await atomicWrite(
			`${roundFolder(run, round)}/${team}.md`,
			`(round not started: ${error instanceof Error ? error.message : String(error)})\n`,
		);
	}
}
/** The round's instruction and where every team's results are; the final round reads every round. */
async function roundPrompt(run: GroupRun, team: string, round: number): Promise<string> {
	const lines = [await roundInstruction(run, round), "", "Team results (read them; check claims against the code):"];
	for (let earlier = run.rounds[round] === "final" ? 0 : round - 1; earlier < round; earlier += 1) {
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
	lines.push("", `Your final message is your round ${round + 1} result; Limen saves it for the next round.`);
	return lines.join("\n");
}

/** Marks the run finished, writes `result.md`, and tells the lead once: a group event, or Herdr when its hook is not running. */
async function finishGroup(run: GroupRun): Promise<void> {
	const text = await groupResult(run);
	await groupLock(groupPath(run), async () => {
		const current = await readRun(run.root, run.id);
		current.finishedAt = Date.now();
		await saveJson(`${groupPath(run)}/run.json`, current);
	});
	await atomicWrite(`${groupPath(run)}/result.md`, `${text}\n`);
	if (await leadHookLive(run.root, run.lead)) {
		await shareResult(run, text);
		await atomicWrite(`${groupPath(run)}/result-delivery`, `group event for lead session ${run.lead}\n`);
		return;
	}
	await promptLeadPane(run, text);
}
async function groupResult(run: GroupRun): Promise<string> {
	const last = run.round;
	const lines = [
		`Group ${run.feature} (${run.id}) finished round ${last + 1} of ${run.rounds.length} (${run.rounds.join(" → ")}).`,
	];
	// The lead decides from the teams' own words: each final message of the last round goes whole, never cut.
	const finalJob = run.rounds[last] === "final" ? roundJobs(run, last)[0] : undefined;
	if (!finalJob) {
		lines.push(`Results of round ${last + 1} (${run.rounds[last]}), one file per team: ${roundFolder(run, last)}/`);
	}
	const ended = finalJob ? [finalJob] : run.teams.flatMap((team) => lastJob(run, last, team) ?? []);
	for (const job of ended) {
		const path = `${roundFolder(run, last)}/${job.team}.md`;
		const result = await jobText(run, job, "result");
		const route = routeName(teamRoute(run, job.team));
		lines.push(`${finalJob ? "Final result" : "Result"} (${job.team}, ${route}): ${path}`, ...(result ? [result] : []));
	}
	lines.push("Teams:");
	for (const team of run.teams) {
		const job = run.members.findLast((member) => member.team === team && member.role === "coordinator");
		const record = job ? await memberRecord(run, job) : undefined;
		const state = job ? (record?.state ?? "") : "not started";
		const branch = record?.branch ?? "";
		// A team that did not finish reaches the lead once, here, with its reason.
		const reason = job && state !== "done" ? ((await endReason(run, job)).split("\n")[0] ?? "") : "";
		const ended = teamEnding(state, (job?.round ?? 0) + 1, reason);
		lines.push(`- ${team} · ${routeName(teamRoute(run, team))} · ${ended}${branch ? ` · ${branch}` : ""}`);
	}
	lines.push(
		`All round results: ${groupPath(run)}/rounds/`,
		`Next: read the result, keep what you choose on one branch and land it, then run limen group close ${run.id}.`,
	);
	return lines.join("\n");
}
/**
 * How a team's last job ended in the group's result: its `state` after the round `round`, counted from 1, and the
 * start of the `reason` it did not finish, so the lead's one line per team stays bounded (A-075, T-10).
 */
export function teamEnding(state: string, round: number, reason: string): string {
	return `${state} after round ${round}${reason ? ` (${reason.slice(0, limitValue("team-reason-characters"))})` : ""}`;
}
/** The lead hook is not running: start a turn on the pane the lead started the group from, two attempts at most. */
async function promptLeadPane(run: GroupRun, text: string): Promise<void> {
	const herdr = herdrBinary();
	const receipt = `${groupPath(run)}/result-delivery`;
	if (!herdr || !run.leadPane) {
		await atomicWrite(receipt, "not delivered: the lead hook is not running and no lead pane is recorded\n");
		return;
	}
	const lines: string[] = [];
	for (let attempt = 1; attempt <= 2; attempt += 1) {
		// The same transport as a job's wake: a long result goes whole over Herdr's socket, not as one argument.
		const outcome = await herdrPrompt(herdr, run.leadPane, text, PROMPT_MS);
		lines.push(
			`attempt ${attempt}: ${outcome.ok ? `turn observed on ${run.leadPane}` : `failed on ${run.leadPane} (${outcome.detail})`}`,
		);
		if (outcome.ok) {
			break;
		}
	}
	await atomicWrite(receipt, `${lines.join("\n")}\n`);
}
