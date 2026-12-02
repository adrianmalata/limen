// The read commands of the GitHub module (T-04), apart from its change commands in src/commands/github.ts, so what a
// read's handler imports reaches no state transition (test/structure.test.ts, D-116 (2)).
import { ensureRegisteredCoordinator } from "../integrations/github-coordinator.ts";
import { claimView, doorbellStatus } from "../integrations/github-copy.ts";
import { githubDoctor } from "../integrations/github-doctor.ts";
import type { CommandText, Success } from "../outcome.ts";
import type { Parsed } from "../parser.ts";
import { repoRoot } from "../project/git.ts";

/** `limen github status`: the binding and the newest local handoff copy. */
export async function githubStatusCommand(_values: Parsed, cwd: string): Promise<Success> {
	return { next: null, text: await doorbellStatus(repoRoot(cwd)) };
}
/** `limen github show <root> <claim-id>`: the claim's request, its text as untrusted GitHub data (A-007). */
export async function githubShowCommand(values: Parsed): Promise<Success> {
	return { next: null, text: await claimView(values.get("root") ?? "", values.get("claim") ?? "") };
}
/** `limen github doctor`: the seat's safety checks for the GitHub module. */
export async function githubDoctorCommand(_values: Parsed, cwd: string, out: CommandText): Promise<undefined> {
	await githubDoctor(repoRoot(cwd), out);
}
/** `limen github ensure [<registered-root>]`: the registered coordinator is live and interactive. */
export async function githubEnsureCommand(values: Parsed, cwd: string): Promise<Success> {
	return { next: null, text: await ensureRegisteredCoordinator(values.get("root"), cwd) };
}
