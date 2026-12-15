/**
 * The seat's accounts and groups as the password and group files name them (T-25 (1)): the one lookup of an account's
 * line, which refuses an account that does not exist, and of a group's id. Root's tools that run a service on an
 * account of its own or restrict one (seat/alerts.ts, seat/egress.ts, seat/github-setup.ts, seat/owner-channel.ts,
 * seat/research-account.ts) share it, so their refusal of a missing account follows one rule; each tool gives the step
 * of that refusal and judges the fields it reads itself.
 */
import { refused } from "../src/outcome.ts";

/**
 * The fields of an account's line that root's tools read (passwd(5)): its uid and its primary group's id, as the line
 * writes them, the second the group of the research spool, where the agents' account makes its files (R-201); its
 * home; and its login shell, which runs every command ssh runs for the account, a forced one too (R-134 Decision 11).
 */
export type AccountEntry = {
	readonly uid: string;
	readonly gid: string;
	readonly home: string;
	readonly shell: string;
};

/** The fields of the line of a file of `name:…` lines (passwd(5), group(5)) whose name field is exactly `name`. */
function namedLine(text: string, name: string): readonly string[] | undefined {
	return text
		.split("\n")
		.map((line) => line.split(":"))
		.find((each) => each[0] === name);
}

/** The line of `account` in the password file's text `passwd`, or undefined when no line names it. */
export function foundAccount(passwd: string, account: string): AccountEntry | undefined {
	const fields = namedLine(passwd, account);
	return fields === undefined
		? undefined
		: { uid: fields[2] ?? "", gid: fields[3] ?? "", home: fields[5] ?? "", shell: fields[6] ?? "" };
}

/**
 * The line of `account` in the password file's text `passwd`, read from `path`, the line whose name field is exactly
 * the account; an account no line names is refused with ACCOUNT_MISSING (exit 1), whose message ends with `step`, the
 * tool's way to create it and run again, which is no Limen command (D-269 (4) (a)).
 */
export function accountEntry(passwd: string, account: string, path: string, step: string): AccountEntry {
	const entry = foundAccount(passwd, account);
	if (entry === undefined) {
		throw refused(
			"ACCOUNT_MISSING",
			`refused: the account ${account} does not exist (no line of ${path} names it); ${step}`,
		);
	}
	return entry;
}

/** The id of the group `group` in the group file's text `groups`, as its line writes it, or undefined when none. */
export function foundGroup(groups: string, group: string): string | undefined {
	return namedLine(groups, group)?.[2];
}
