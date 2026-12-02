// The commands of the GitHub module that change state; its read commands are in src/commands/github-read.ts (T-04).
import {
	connectDoorbell,
	disconnectDoorbell,
	type GithubJobRoute,
	handOffClaim,
	recordNoJobAnswer,
	startClaimJob,
} from "../integrations/github-claims.ts";
import { pollGithub } from "../integrations/github-poller.ts";
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { repoRoot } from "../project/git.ts";

/** `limen github connect`: binds origin to this Herdr coordinator. */
export async function githubConnectCommand(_values: Parsed, cwd: string): Promise<Success> {
	return { next: null, text: await connectDoorbell(repoRoot(cwd)) };
}
/** `limen github disconnect`: removes the binding. */
export async function githubDisconnectCommand(_values: Parsed, cwd: string): Promise<Success> {
	return { next: null, text: await disconnectDoorbell(repoRoot(cwd)) };
}
/** `limen github poll`: one polling pass as the isolated App user, through the runner of T-38 (D-070). */
export const githubPollCommand = operationHandler(async function githubPollCommand(
	_values: Parsed,
	_cwd: string,
	out: CommandText,
): Promise<undefined> {
	await pollGithub(out);
});
/** `limen github deliver`: the poller rings the coordinator with one claim. */
export function githubDeliverCommand(values: Parsed, _cwd: string, out: CommandText): Promise<Success | undefined> {
	return handOffClaim(values.get("root") ?? "", values.get("claim") ?? "", values.get("nonce") ?? "", out);
}
/** `limen github review`: the coordinator starts a review job for a pull request claim, through the runner of T-38. */
export const githubReviewCommand = operationHandler(function githubReviewCommand(
	values: Parsed,
	_cwd: string,
	out: CommandText,
): Promise<Success> {
	const job = { model: jobRoute(values) };
	return startClaimJob("review", values.get("root") ?? "", values.get("claim") ?? "", job, out, values.commandLine());
});
/** `limen github work`: the coordinator starts a task job for a claim, through the runner of T-38. */
export const githubWorkCommand = operationHandler(function githubWorkCommand(
	values: Parsed,
	_cwd: string,
	out: CommandText,
): Promise<Success> {
	const task = values.get("task") ?? "";
	const job = task.trim() ? { model: jobRoute(values), task } : undefined;
	return startClaimJob("work", values.get("root") ?? "", values.get("claim") ?? "", job, out, values.commandLine());
});
/** `limen github resolve`: the coordinator records a no-job answer for a claim. */
export async function githubResolveCommand(values: Parsed): Promise<Success> {
	const text = await recordNoJobAnswer(
		values.get("root") ?? "",
		values.get("claim") ?? "",
		values.get("nonce") ?? "",
		values.get("answer") ?? "",
	);
	return { next: null, text };
}

/** The model route of a GitHub job, from its four required flags. */
function jobRoute(values: Parsed): GithubJobRoute {
	return {
		engine: values.get("engine") ?? "",
		provider: values.get("provider") ?? "",
		model: values.get("model") ?? "",
		thinking: values.get("thinking") ?? "",
	};
}
