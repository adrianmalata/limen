// The change commands of the ticket group, apart from its read command in src/commands/ticket-read.ts (D-116 (2),
// R-065).
import { operationHandler } from "../operation.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { closeDoneTickets, newTicket } from "../spec/ticket-folders.ts";
import { commitTicket, dropTicket, renumberTicket, startTicket } from "../spec/ticket-moves.ts";

/**
 * `limen ticket new`: writes a ticket in planned/ with the next free number, a survey ticket's criteria with
 * `--survey`, its milestone with `--milestone` and its estimate with `--estimate`, after the closed tickets' work times
 * it lists for the estimate's basis (R-219), through the runner of T-38; its success names it in `ids.ticket`.
 */
export const ticketNewCommand = operationHandler(async function ticketNewCommand(
	values: Parsed,
	cwd: string,
): Promise<Success> {
	const request = {
		title: values.get("title") ?? "",
		touches: values.get("touches")?.split(",") ?? [],
		milestone: values.get("milestone"),
		survey: values.has("survey"),
		estimate: values.get("estimate"),
	};
	return newTicket(request, cwd, values.commandLine());
});

/** `limen ticket start`: moves a planned ticket to active/ in one commit, through the runner of T-38. */
export const ticketStartCommand = operationHandler(async function ticketStartCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return startTicket(values.get("ticket") ?? "", cwd, out, values.commandLine());
});

/** `limen ticket drop`: moves a planned or active ticket to dropped/ with its outcome.md in one commit. */
export const ticketDropCommand = operationHandler(async function ticketDropCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return dropTicket(values.get("ticket") ?? "", values.get("why") ?? "", cwd, out, values.commandLine());
});

/** `limen ticket renumber`: gives a planned ticket a free number in one commit (A-045, R-166). */
export const ticketRenumberCommand = operationHandler(async function ticketRenumberCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return renumberTicket(values.get("ticket") ?? "", values.get("to") ?? "", cwd, out, values.commandLine());
});

/** `limen ticket commit`: commits a planned or active ticket's folder alone, once the ticket check passes. */
export const ticketCommitCommand = operationHandler(async function ticketCommitCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<Success> {
	return commitTicket(values.get("ticket") ?? "", cwd, out, values.commandLine());
});

/**
 * `limen ticket done`: the close `limen land` makes, for work that landed by a hand merge or needed no code, through
 * the runner of T-38.
 */
export const ticketDoneCommand = operationHandler(async function ticketDoneCommand(
	values: Parsed,
	cwd: string,
	out: CommandText,
): Promise<undefined> {
	await closeDoneTickets(values.list("tickets"), values.get("on"), cwd, out, values.commandLine());
});
