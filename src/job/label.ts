// The one builder of a job's label (T-24, T-25 (1), R-067): code builds it from data, so no coordinator writes one and
// no flag gives one. A job of a ticket is `<title> · <word> r<round> · FNNN`, its title the "what becomes true" sentence
// of its ticket as the published copy holds it, its role word and round from its record (R-069 Decision (2)); a job of
// no ticket is its task's first line and its role word. The title, or the line, is cut at a word with a visible `…`
// (src/word-cut.ts), so the whole is at most the registry's label-characters (T-10); the full title stays in the
// ticket. Herdr's ` · running` and the state tails are no part of it: Limen adds them to the tab, not to the label.
// Spawn and continue build their jobs' labels here; the GitHub and group modules keep their own forms.
import { limitValue } from "../limit-registry.ts";
import { fitted, width } from "../word-cut.ts";

/** The most characters of a label, where it is built (T-10, T-24). */
const LABEL_CHARACTERS = limitValue("label-characters");

/**
 * What a job's label is built from: its role, and either its ticket's number with the ticket's title and the review
 * round its record holds, none for a job of no counted round, or, for a job of no ticket, its task's first line.
 */
export type LabelFacts = { readonly role: string } & (
	| { readonly ticket: string; readonly title: string; readonly round: number | undefined }
	| { readonly ticket?: undefined; readonly subject: string }
);

/**
 * The label of the job `facts` describe: `<title> · <word> r<round> · FNNN`, or `<title> · <word> · FNNN` with no
 * round, or `<subject> · <word>` with no ticket; the title or the subject, its runs of white space one space each, cut
 * so that the whole is at most `LABEL_CHARACTERS`.
 */
export function jobLabel(facts: LabelFacts): string {
	const round = facts.ticket === undefined ? undefined : facts.round;
	const word = roleWord(facts.role, round);
	const tail =
		facts.ticket === undefined
			? ` · ${word}`
			: ` · ${word}${round === undefined ? "" : ` r${round}`} · ${facts.ticket}`;
	const head = (facts.ticket === undefined ? facts.subject : facts.title).replace(/\s+/g, " ").trim();
	return `${fitted(head, LABEL_CHARACTERS - width(tail))}${tail}`;
}

/**
 * The word of a job of `role` in round `round` (R-069 Decision (2)): `review` for a reviewer; for a worker, `worker` in
 * its ticket's first round or with none and `repair` in a later one, as T-24 names "repair r2"; any other role's own
 * name. It reads only the record's role and round.
 */
function roleWord(role: string, round: number | undefined): string {
	if (role === "reviewer") {
		return "review";
	}
	if (role === "worker") {
		return round !== undefined && round > 1 ? "repair" : "worker";
	}
	return role;
}
