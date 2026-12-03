// The one ticket number (R-061 Decision 12, T-25 (1)): F and three or more digits, the form `ticketCode` writes. Every
// reader of a ticket number in a folder's name, a path, a label, a branch, a command word or a final line builds on
// `TICKET_FORM`, and matches it case-insensitively where it reads a label or a branch. It imports nothing, so
// src/outcome.ts and src/parser.ts read it while they load.

/** The form of a ticket number, for a pattern that holds one: F and three or more digits. */
export const TICKET_FORM = "F\\d{3,}";
/** A ticket number alone, as a final line's `ids.ticket` holds it. */
export const TICKET_NUMBER = new RegExp(`^${TICKET_FORM}$`);
/** The name of a ticket folder, `FNNN-slug`: its number, then its slug. */
export const TICKET_FOLDER_NAME = new RegExp(`^(${TICKET_FORM})-(.+)$`);

/** The ticket numbers that `text`, such as a job's label or a branch, names as words, in any case, upper-cased in order. */
export function ticketNumbersIn(text: string): string[] {
	return [...text.matchAll(new RegExp(`\\b${TICKET_FORM}\\b`, "gi"))].map((match) => match[0].toUpperCase());
}

/** The ticket number of `number`, with its digits padded to three: `F007`. */
export function ticketCode(number: number): string {
	return `F${String(number).padStart(3, "0")}`;
}
