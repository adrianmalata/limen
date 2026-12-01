/**
 * The seat's accounts as the password file names them (T-25 (1)): the one lookup of an account's line, which refuses an
 * account that does not exist. Root's tools that run a service on an account of its own or restrict one
 * (seat/alerts.ts, seat/egress.ts) share it, so their refusal of a missing account follows one rule; each tool gives
 * the next command of that refusal and judges the fields it reads itself.
 */
import { SeatFailure } from "./tool-outcome.ts";

/** The fields of an account's line that root's tools read (passwd(5)): its uid, as the line writes it, and its home. */
export type AccountEntry = { readonly uid: string; readonly home: string };

/**
 * The line of `account` in the password file's text `passwd`, read from `path`, the line whose name field is exactly
 * the account; an account no line names is refused with exit 1 and `next`, the tool's way to create it and run again.
 */
export function accountEntry(passwd: string, account: string, path: string, next: string): AccountEntry {
	const fields = passwd
		.split("\n")
		.map((line) => line.split(":"))
		.find((each) => each[0] === account);
	if (fields === undefined) {
		throw new SeatFailure(1, `refused: the account ${account} does not exist (no line of ${path} names it)`, next);
	}
	return { uid: fields[2] ?? "", home: fields[5] ?? "" };
}
