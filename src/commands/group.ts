import { closeGroup, shareFinding, showGroupStatus, startGroup, stopGroup } from "../job/group-control.ts";
import { landGroup } from "../job/group-land.ts";
import { advanceGroup } from "../job/group-rounds.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { limenRoot } from "../project/git.ts";

/**
 * `limen group start`: starts the group and prints its id, through the runner of T-38; the same command line is the
 * rerun a partial start names.
 */
export const groupStartCommand = operationHandler(async function groupStartCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	const request = {
		folder: values.get("folder") ?? "",
		rounds: values.get("rounds"),
		workers: values.get("workers"),
		timeout: values.get("timeout"),
		extensions: values.list("extension"),
		teamExtensions: values.list("team-extension"),
	};
	return { next: null, text: (await startGroup(request, cwd, out, values.commandLine())).id };
});
/**
 * `limen group advance` (internal): a finished team job starts this; it moves the group only once its round ended, through
 * the runner of T-38 (R-206 Change 7).
 */
export const groupAdvanceCommand = operationHandler(async function groupAdvanceCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await advanceGroup(limenRoot(cwd), values.get("group") ?? "", out);
});
/** `limen group status`: the run, its round, its result once finished and every member's state, through the runner of T-38. */
export const groupStatusCommand = operationHandler(async function groupStatusCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await showGroupStatus(values.get("group"), cwd, out);
});
/** `limen group share`: a finding for every other team, or for one with `--team`, through the runner of T-38. */
export const groupShareCommand = operationHandler(async function groupShareCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	const again = values.commandLine();
	const id = await shareFinding(values.get("group"), values.list("finding"), values.get("team"), cwd, again);
	return { next: null, text: id };
});
/** `limen group stop`: the coordinator blocks new launches and stops every member job, through the runner of T-38. */
export const groupStopCommand = operationHandler(async function groupStopCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await stopGroup(values.get("group"), cwd, out);
});
/**
 * `limen group land`: the coordinator's job of the group's final result, made at its tip through the runner of T-38, or
 * the one its run records; it prints the job and the review of its tip (R-205).
 */
export const groupLandCommand = operationHandler(async function groupLandCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	const landed = await landGroup({ group: values.get("group"), again: values.commandLine() }, cwd);
	return { next: landed.next, ids: { job: landed.id }, text: landed.text };
});
/** `limen group close`: the coordinator closes a group whose members are over, through the runner of T-38. */
export const groupCloseCommand = operationHandler(async function groupCloseCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await closeGroup(values.get("group"), cwd, out, values.commandLine());
});
