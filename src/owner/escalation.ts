// `limen escalate` (A-015 L3, T-05 3a, R-178), an operation of T-38: once a ticket used its review rounds, the
// registered coordinator writes the escalation of it to the owner in four parts that code checks present and non-empty
// (what the problem is, what was tried, why it failed, the alternatives), and Limen keeps it as a coordinator's question
// of kind `escalation` that names the ticket, a file of its own in `.limen/questions/` (R-178 Decision (1)). Only the
// owner channel's `round` or `abandon` closes it, which the seat sweep's escalation step applies
// (src/runtime/escalation-step.ts); `limen answer` refuses it (src/owner/question-changes.ts), and no command of the
// coordinator or of a job raises a ticket's round limit (src/job/rounds.ts). Validate checks the coordinator, the ticket
// in `planned/` or `active/`, its count at its limit and no open escalation of it (R-178 Decision (7)), then the four
// parts; apply writes the question under the questions lock through the one writer of a question file, so a refusal
// writes nothing.
import { ESCALATION_TEXTS, type Question } from "../job/record.ts";
import { ticketRoundState } from "../job/rounds.ts";
import { runOperation } from "../operation.ts";
import { LimenError, refused } from "../outcome.ts";
import { limenRoot } from "../project/git.ts";
import { registeredCoordinator } from "../runtime/coordinator-registration.ts";
import { openTicketRefusal } from "../spec/lanes.ts";
import { writeQuestion } from "./question-changes.ts";
import { openQuestions, questionsFolder } from "./questions.ts";

/** A part of an escalation, by its flag's name (Decision (6)). */
type EscalationPart = (typeof ESCALATION_TEXTS)[number];
/** What `limen escalate` was given: the ticket's number, and each of the four parts its flag gave. */
export type EscalateInput = { readonly ticket: string } & { readonly [K in EscalationPart]: string | undefined };
/** What `limen escalate` recorded: the question, and the project's root, whose name the owner channel's actions take. */
export type Escalated = { readonly question: Question; readonly root: string };
/** What escalate's validate decided: the project, the ticket, its round limit, and the four parts, trimmed. */
type EscalationPlan = {
	readonly root: string;
	readonly ticket: string;
	readonly limit: number;
	readonly parts: { readonly [K in EscalationPart]: string };
};

/**
 * `limen escalate <FNNN>` (T-26 (1), T-38): validate checks that the registered coordinator runs it, that the ticket is
 * in the checkout's `planned/` or `active/` (TICKET_CLOSED, NO_TICKET), that its count of rounds reached its limit
 * (ROUNDS_LEFT, naming both), that no escalation of it is open (ESCALATED, naming its number) and that every part is
 * there (ESCALATION_PARTS, naming each that is not); apply numbers the question under the questions lock and writes it.
 * `again` is the command line, the `next` of STATE_CHANGED.
 */
export async function escalateTicket(input: EscalateInput, cwd: string, again: string): Promise<Escalated> {
	return runOperation<EscalationPlan, Escalated>({
		again,
		validate: async (view) => {
			const root = limenRoot(cwd);
			const coordinator = await registeredCoordinator(root);
			if (coordinator instanceof LimenError) {
				throw coordinator;
			}
			const ticket = input.ticket.toUpperCase();
			const why = "an escalation of it would wait for the owner on work that is over; escalate an open ticket";
			const closed = openTicketRefusal(root, ticket, why);
			if (closed !== undefined) {
				throw closed;
			}
			const { limit } = await view.hold(`the review rounds of ${ticket} in ${root}`, async () => {
				const state = await ticketRoundState(root, ticket, view);
				if (state.count < state.limit) {
					throw refused(
						"ROUNDS_LEFT",
						`ticket ${ticket} has used ${state.count} of its ${state.limit} review rounds, so a round is left and nothing waits for the owner; limen escalate takes a ticket whose rounds are used up`,
					);
				}
				return state;
			});
			await view.hold(`the open escalations of ${ticket} in ${root}`, async () => {
				const open = (await openQuestions(root, view)).find(
					({ question }) => question.kind === "escalation" && question.ticket === ticket,
				);
				if (open !== undefined) {
					throw refused(
						"ESCALATED",
						`ticket ${ticket} has the open escalation ${open.question.id}, and one escalation of a ticket waits for the owner at a time; limen status shows it`,
						"limen status",
					);
				}
				return "none";
			});
			return { root, ticket, limit, parts: checkedParts(input) };
		},
		lock: ({ root }) => ({ folder: questionsFolder(root) }),
		apply: async ({ root, ticket, limit, parts }) => {
			const question = await writeQuestion(root, {
				kind: "escalation",
				asked: new Date().toISOString(),
				question: `${ticket} used its ${limit} review rounds: one more round, or abandon?`,
				ticket,
				...parts,
			});
			return { question, root };
		},
	});
}

/**
 * The four parts of `input`, each trimmed, once each is there and non-empty (A-015 L3); else ESCALATION_PARTS, which
 * names every part that is missing or blank, so one more call can give them all.
 */
function checkedParts(input: EscalateInput): EscalationPlan["parts"] {
	const missing = ESCALATION_TEXTS.filter((part) => !input[part]?.trim());
	if (missing.length > 0) {
		const named = missing.map((part) => `--${part}`).join(", ");
		throw refused(
			"ESCALATION_PARTS",
			`an escalation needs ${ESCALATION_TEXTS.map((part) => `--${part}`).join(", ")}, each non-empty, and here ${named} ${missing.length === 1 ? "is" : "are"} missing or empty; give every part and escalate again`,
		);
	}
	const [problem = "", tried = "", why = "", alternatives = ""] = ESCALATION_TEXTS.map(
		(part) => input[part]?.trim() ?? "",
	);
	return { problem, tried, why, alternatives };
}
