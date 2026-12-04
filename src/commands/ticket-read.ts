// The read command of the ticket group (T-04), apart from its change commands in src/commands/ticket.ts, so what a
// read's handler imports reaches no state transition (test/structure.test.ts, D-116 (2), R-065).
import type { CommandText } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { checkBranchTickets } from "../spec/ticket-check.ts";

/** `limen ticket check`: the land gate on demand, for the tickets a branch changes. */
export async function ticketCheckCommand(values: Parsed, cwd: string, out: CommandText): Promise<undefined> {
	await checkBranchTickets(values.get("branch"), cwd, out);
}
