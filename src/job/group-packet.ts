// A group member's packet, which src/job/spawning.ts puts before its task and writes as the job's fixed text (R-220):
// the group contract, `templates/group-member.md`, the member's place in the group and the packet files, and for a
// team's first job its round's instruction with the line that ends every round but the final one (D-262 (7)), which the
// later rounds' continuations end with too (src/job/group-rounds.ts), whose fixed text holds the place before them.
import { existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { withoutComments } from "../runtime/context-message.ts";
import type { GroupMember, GroupRun, TeamRoute } from "./group-registry.ts";
import { FINAL_ROUND, teamRoute } from "./group-registry.ts";
import { TEAM_ROLE } from "./record.ts";

const PACKAGE_ROOT = fileURLToPath(new URL("../..", import.meta.url)).replace(/\/$/, "");

/**
 * `templates/group-member.md`: the contract every member reads, then one `## Round: NAME` section per round. It is read
 * through the one function that strips a package text's source comments (T-25 (1)), so no member's task holds one.
 */
async function memberTemplate(): Promise<{ contract: string; rounds: Map<string, string> }> {
	const template = withoutComments(await readFile(`${PACKAGE_ROOT}/templates/group-member.md`, "utf8"));
	const [contract = "", ...sections] = template.split(/^## Round: /m);
	const rounds = new Map<string, string>();
	for (const section of sections) {
		const [name = "", ...body] = section.split("\n");
		rounds.set(name.trim(), body.join("\n").trim());
	}
	return { contract: contract.trim(), rounds };
}
export async function roundNames(): Promise<string[]> {
	return [...(await memberTemplate()).rounds.keys()];
}
/**
 * The group contract, the template's text before its first round, which every member's place starts with; the budget
 * test of a member's fixed text measures it (T-09, R-086).
 */
export async function memberContract(): Promise<string> {
	return (await memberTemplate()).contract;
}
/**
 * The lines that end the instruction of the round `round` of `run`, counted from 0: a blank line and the line that says
 * Limen saves the team's final message for the next round; none for the final round, whose continuation holds the
 * synthesis rule, which says what its final message is (D-262 (3) and (7)).
 */
export function roundEnd(run: Pick<GroupRun, "rounds">, round: number): string[] {
	if (run.rounds[round] === FINAL_ROUND) {
		return [];
	}
	return ["", `Your final message is your round ${round + 1} result; Limen saves it for the next round.`];
}
/** What a team does in this round, headed by its place in the run. */
export async function roundInstruction(run: GroupRun, round: number): Promise<string> {
	const name = run.rounds[round] ?? "";
	const body = (await memberTemplate()).rounds.get(name) ?? "";
	return `Round ${round + 1} of ${run.rounds.length}: ${name}. ${body}`;
}
export const routeName = (route: TeamRoute): string =>
	`${route.engine} ${route.provider}/${route.model} ${route.thinking}`;

/**
 * The packet of `member` of `team`: its place (`memberPlace`); a team's first job also gets its round, after a blank
 * line, which ends with its round line (`roundEnd`), and a worker none, since it works in no round of its own. The job's
 * spawn writes the packet as its fixed text too, which the fixed-text hook sends again after a compaction (R-220).
 */
export async function memberPacket(run: GroupRun, team: string, member: GroupMember): Promise<string> {
	const place = await memberPlace(run, team, member.role);
	if (member.role !== TEAM_ROLE) {
		return place;
	}
	const round = member.round ?? 0;
	return [place, "", await roundInstruction(run, round), ...roundEnd(run, round)].join("\n");
}
/**
 * The packet of a member of `role` in `team` without its round: the contract, the member's place in the group and the
 * packet paths, which a member's job holds for its session's whole life and a round's continuation holds in its fixed
 * text before its own round (R-220 Decision 2). A worker's spawn takes the team's route from the run
 * (src/job/spawning.ts), so the place names the route and no flag that would give one, which spawn refuses (R-152).
 */
export async function memberPlace(run: GroupRun, team: string, role: string): Promise<string> {
	const route = teamRoute(run, team);
	const lines = [
		await memberContract(),
		"",
		`Canonical root: ${run.root}`,
		`Group: ${run.id} · ${team} · feature ${run.feature}`,
		`Limen command (use this path for every limen command): ${PACKAGE_ROOT}/bin/limen`,
	];
	if (role === TEAM_ROLE) {
		lines.push(
			run.workersPerTeam
				? `Worker allowance: ${run.workersPerTeam}. Launch each worker with limen spawn worker "task"; it runs on your team's route, ${routeName(route)}.`
				: "Worker allowance: none. Do the work yourself.",
		);
		if (run.teamExtensions && run.workersPerTeam) {
			lines.push("Team extensions are inherited automatically. Omit --extension.");
		}
	}
	lines.push(...(await packetFiles(run, team)));
	return lines.join("\n");
}
/**
 * Ticket always; brief and approach note when the coordinator wrote them. The approach note goes inline, the rest as
 * paths.
 */
async function packetFiles(run: GroupRun, team: string): Promise<string[]> {
	const lines: string[] = [];
	const files = [
		["Ticket", `${run.feature}/ticket.md`],
		["Brief", `${run.feature}/group/brief.md`],
		["Approach note", `${run.feature}/group/teams/${team}.md`],
	] as const;
	for (const [name, path] of files) {
		if (!existsSync(`${run.root}/${path}`)) {
			continue;
		}
		if (name === "Approach note") {
			lines.push(`Approach note:\n${(await readFile(`${run.root}/${path}`, "utf8")).trim()}`);
		} else {
			lines.push(`${name}: ${path}`);
		}
	}
	return lines;
}
