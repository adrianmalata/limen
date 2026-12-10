// The seat sweep's escalation step (A-015 L3, T-05 3a, R-178 Change 7): the owner's resolution of an escalation, done
// on the agents' account. The owner channel's forced command `round` or `abandon` only records the owner's action
// beside the published copy (src/project/published-copy.ts), and checks only the form of the question's number; this
// step, once per sweep and project, checks the question and applies each record whose question is an open escalation
// of a ticket in `planned/` or `active/` (Decision (4)). `round` resolves the question, which raises the ticket's round
// limit by one (src/job/rounds.ts); `abandon` abandons each finished job of the ticket that holds unlanded work as
// `limen abandon` does, its work kept on `limen/abandon/<id>` (src/job/abandoning.ts), drops the ticket through
// `limen ticket drop`'s operation with a reason that names the question (src/spec/ticket-moves.ts), then resolves the
// question (Decision (11)); each leaves the coordinator the project's wake `escalation`, whose header the hook computes
// from the question file (src/project/project-wake.ts). It runs only when no job of the project runs (§7 D3): the check
// and the changes hold the jobs lock, under which spawn and continue name every new job, so a running job makes it a
// wait line, not a failure. A record of a question that is missing, of another kind, resolved by the other action or
// of a ticket that left the open lanes changes nothing, and the step says why; one its own action resolved needs
// nothing more but its wake, which is left when a cut run left none. A refusal of an abandon or of the drop fails the
// step, so the next sweep resumes there: an abandoned job is no longer unlanded work, and a dropped ticket's drop again
// changes nothing. So an `abandon` whose ticket is in `dropped/` with its question still open, as a run cut after the
// drop leaves it, is applied as well, with no second drop (review round 1 (1)); a `round` of a ticket out of the open
// lanes, and an `abandon` of one in `done/`, still change nothing.
import { realpathSync } from "node:fs";
import { abandonJob } from "../job/abandoning.ts";
import { liveJobs } from "../job/migration.ts";
import { jobsLock } from "../job/reference.ts";
import { ticketNumberOf, ticketRoundState } from "../job/rounds.ts";
import { unlandedWork } from "../job/unlanded.ts";
import { withLock } from "../lock.ts";
import { runOperation } from "../operation.ts";
import { type CommandText, environmentError, isRefusal } from "../outcome.ts";
import { resolveEscalation } from "../owner/question-changes.ts";
import { coordinatorQuestion, openTicketNumbers } from "../owner/questions.ts";
import { leaveProjectWake } from "../project/project-wake.ts";
import { copyLayout, type EscalationRecord, projectName, readEscalationRecords } from "../project/published-copy.ts";
import { dropOperation } from "../spec/ticket-moves.ts";
import { laneFolders } from "../spec/tickets.ts";

/** The command that runs the step again, the `next` of each of its failures. */
const AGAIN = "limen seat sweep";

/**
 * What an escalation record asks of the project now: its application to the open escalation of `ticket`; nothing more,
 * since its own action resolved the question; or nothing, for the reason `why`.
 */
type Standing =
	| { readonly kind: "apply"; readonly ticket: string }
	| { readonly kind: "applied" }
	| { readonly kind: "nothing"; readonly why: string };
/** The numbers of a project's tickets in `planned/` or `active/`, and in `dropped/`. */
type TicketLanes = { readonly open: ReadonlySet<string>; readonly dropped: ReadonlySet<string> };

/**
 * The escalation step of the project at `root`: nothing without an escalation record; a line in `out` for each record
 * that changes nothing, and the wake of each one its own action resolved, unless the wake is there; then, under the
 * jobs lock, a wait line while a job of the project runs, else each record that is still due applied, with its line.
 * A failure throws, an environment's or a refusal of the abandon or the drop as ESCALATION_WAITS, for the sweep to name
 * with the project's other failures; the next sweep tries again.
 */
export async function escalationStep(root: string, out: CommandText): Promise<void> {
	const real = realpathSync(root);
	const records = readEscalationRecords(copyLayout(real).state);
	if (records.length === 0) {
		return;
	}
	const due: EscalationRecord[] = [];
	const lanes = ticketLanes(real);
	for (const record of records) {
		const standing = standingOf(real, record, lanes);
		if (standing.kind === "applied") {
			// A run cut after the resolution left no wake; one that is there, delivered or not, stays as it is.
			await leaveProjectWake(real, "escalation", record.question);
		} else if (standing.kind === "nothing") {
			out.line(standing.why);
		} else {
			due.push(record);
		}
	}
	if (due.length === 0) {
		return;
	}
	await withLock(jobsLock(real), async () => {
		const running = await liveJobs(real);
		const [first] = running;
		if (first !== undefined) {
			const more = running.length > 1 ? ` and ${running.length - 1} more` : "";
			const named = due.map(({ action, question }) => `${action} of ${question}`).join(", ");
			out.line(`kept the owner's ${named} in ${real} for the next sweep: job ${first.id}${more} runs`);
			return;
		}
		for (const record of due) {
			// Another sweep may have applied the record while this one waited for the lock.
			const standing = standingOf(real, record, ticketLanes(real));
			if (standing.kind === "apply") {
				out.line(await apply(real, record, standing.ticket, out));
			}
		}
	});
}

/**
 * The numbers of the tickets of the project at `root`, upper-cased: those in `planned/` or `active/`, by the one rule
 * of an open escalation (src/owner/questions.ts), and those in `dropped/`.
 */
function ticketLanes(root: string): TicketLanes {
	const dropped = laneFolders(root).filter(({ lane }) => lane === "dropped");
	return { open: openTicketNumbers(root), dropped: new Set(dropped.map(({ code }) => code.toUpperCase())) };
}

/**
 * What the escalation record `record` asks of the project at `root`, whose tickets by lane are `lanes`: nothing for a
 * record of another project, a question that is missing or no escalation, one the other action resolved, or one whose
 * ticket left `planned/` and `active/` (Decision (4)), each with why; nothing more for one its own action resolved;
 * else its application. An `abandon` whose ticket is in `dropped/` is applied too, since a run cut after its drop left
 * the question open (review round 1 (1)): the owner asked for that end, and the ticket has it. A question file that
 * does not read throws.
 */
function standingOf(root: string, record: EscalationRecord, lanes: TicketLanes): Standing {
	const { question: id, action } = record;
	const nothing = (why: string): Standing => ({
		kind: "nothing",
		why: `the owner's ${action} of ${id} in ${root} changes nothing: ${why}`,
	});
	if (record.project !== projectName(root)) {
		return nothing(`its record names the project ${record.project}`);
	}
	const question = coordinatorQuestion(root, id);
	if (question === undefined) {
		return nothing(`no question ${id} is there`);
	}
	if (question.kind !== "escalation") {
		return nothing(`${id} is a ${question.kind}, not an escalation`);
	}
	const { resolved, ticket } = question;
	if (resolved?.by === action) {
		return { kind: "applied" };
	}
	if (resolved !== undefined) {
		return nothing(`the owner's ${resolved.by} resolved ${id} at ${resolved.at}`);
	}
	if (ticket !== undefined && lanes.open.has(ticket)) {
		return { kind: "apply", ticket };
	}
	if (action === "abandon" && ticket !== undefined && lanes.dropped.has(ticket)) {
		return { kind: "apply", ticket };
	}
	const left = action === "abandon" ? "planned/, active/ or dropped/" : "planned/ or active/";
	return nothing(`its ticket ${ticket ?? "(none)"} is no longer in ${left}`);
}

/**
 * The owner's `record` applied to the unresolved escalation of `ticket` in the project at `root`, its line returned:
 * `round` resolves the question; `abandon` abandons each finished job of the ticket that holds unlanded work, whose
 * lines go to `out`, drops the ticket, which a ticket in `dropped/` already needs no commit for (`dropOperation`), with
 * the line of each source of the picture map its commit rewrote to `out` too (R-167), then resolves the question. Each
 * leaves the wake `escalation` after the resolution.
 */
async function apply(root: string, record: EscalationRecord, ticket: string, out: CommandText): Promise<string> {
	const id = record.question;
	if (record.action === "round") {
		await resolveEscalation(root, id, "round");
		await leaveProjectWake(root, "escalation", id);
		const { count, limit } = await ticketRoundState(root, ticket);
		return `the owner gave ${ticket} one more round by ${id} in ${root}: ${count} of its ${limit} review rounds used`;
	}
	const works = (await unlandedWork(root)).filter(
		(work) => work.ticket !== undefined && ticketNumberOf(work.ticket) === ticket,
	);
	for (const work of works) {
		const said = await waiting(id, () => abandonJob(work.id, root, AGAIN));
		for (const line of said.split("\n")) {
			out.line(`abandon of ${work.id}: ${line}`);
		}
	}
	const why = `the owner abandoned it through the owner channel, escalation ${id}`;
	const moved = await waiting(id, () =>
		runOperation(dropOperation({ root: () => root, code: ticket, again: AGAIN }, why)),
	);
	for (const line of moved.rewritten) {
		out.line(`drop of ${ticket}: ${line}`);
	}
	await resolveEscalation(root, id, "abandon");
	await leaveProjectWake(root, "escalation", id);
	const jobs = works.length === 1 ? "1 job" : `${works.length} jobs`;
	const where = `${moved.moved ? "" : "already "}in ${moved.folder}`;
	return `the owner abandoned ${ticket} by ${id} in ${root}: ${jobs} abandoned, the ticket ${where}`;
}

/**
 * What `work` gives, or, for its refusal, ESCALATION_WAITS, an environment failure that names the abandon of the
 * escalation `id` that waits and the refusal, so the sweep names it and runs the step again (T-02); any other failure
 * goes on as it is.
 */
async function waiting<T>(id: string, work: () => Promise<T>): Promise<T> {
	try {
		return await work();
	} catch (error) {
		if (!isRefusal(error)) {
			throw error;
		}
		throw environmentError(
			"ESCALATION_WAITS",
			`the owner's abandon of ${id} waits: ${error.code}: ${error.message}`,
			AGAIN,
		);
	}
}
