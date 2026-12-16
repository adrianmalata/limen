// The commands of the GitHub module that change state; its read commands are in src/commands/github-read.ts (T-04).
// Each goes through the runner of T-38 (D-070), and the same command line is the rerun a STATE_CHANGED names.
import {
	connectDoorbell,
	disconnectDoorbell,
	handOffClaim,
	recordNoJobAnswer,
	startClaimJob,
} from "../integrations/github-claims.ts";
import { pollGithub } from "../integrations/github-poller.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";

/** `limen github connect`: binds origin to this Herdr coordinator, through the runner of T-38. */
export const githubConnectCommand = operationHandler(async function githubConnectCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	return { next: null, text: await connectDoorbell(cwd, values.commandLine()) };
});
/** `limen github disconnect`: removes the binding, through the runner of T-38. */
export const githubDisconnectCommand = operationHandler(async function githubDisconnectCommand(
	_values: Parsed,
	cwd: string,
): Promise<Success> {
	return { next: null, text: await disconnectDoorbell(cwd) };
});
/** `limen github poll`: one polling pass as the isolated App user, through the runner of T-38 (D-070). */
export const githubPollCommand = operationHandler(async function githubPollCommand(
	_values: Parsed,
	_cwd: string,
	out: CommandText,
): Promise<undefined> {
	await pollGithub(out);
});
/** `limen github deliver`: the poller rings the coordinator with one claim, through the runner of T-38. */
export const githubDeliverCommand = operationHandler(function githubDeliverCommand(
	values: Parsed,
	_cwd: string,
	out: CommandText,
): Promise<undefined> {
	return handOffClaim(values.get("root") ?? "", values.get("claim") ?? "", values.get("nonce") ?? "", out);
});
/**
 * `limen github review`: the coordinator starts a review job for a pull request claim, through the runner of T-38, on
 * the reviewer's route of the routes file.
 */
export const githubReviewCommand = operationHandler(function githubReviewCommand(
	values: Parsed,
	_cwd: string,
	out: CommandText,
): Promise<Success> {
	return startClaimJob("review", values.get("root") ?? "", values.get("claim") ?? "", {}, out, values.commandLine());
});
/**
 * `limen github work`: the coordinator starts a task job for a claim, through the runner of T-38, on the worker's route
 * of the routes file.
 */
export const githubWorkCommand = operationHandler(function githubWorkCommand(
	values: Parsed,
	_cwd: string,
	out: CommandText,
): Promise<Success> {
	const task = values.get("task") ?? "";
	const job = task.trim() ? { task } : undefined;
	return startClaimJob("work", values.get("root") ?? "", values.get("claim") ?? "", job, out, values.commandLine());
});
/** `limen github resolve`: the coordinator records a no-job answer for a claim, through the runner of T-38. */
export const githubResolveCommand = operationHandler(async function githubResolveCommand(
	values: Parsed,
): Promise<Success> {
	const text = await recordNoJobAnswer(
		values.get("root") ?? "",
		values.get("claim") ?? "",
		values.get("nonce") ?? "",
		values.get("answer") ?? "",
		values.commandLine(),
	);
	return { next: null, text };
});
