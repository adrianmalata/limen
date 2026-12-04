// The ready `limen ask --kind request` that a refusal names in its `next` when its step is a change of an owner file,
// which only the owner makes through the owner channel (T-21 (1), R-068 Change 10): the refusal's own words give its
// parts, so the coordinator runs it as it stands, and no person's name stands in a refusal.
import { limenCommand } from "../parser.ts";

/** A request's parts (T-15 (4)): what is needed, what goes on without it, and the concrete question. */
export type OwnerRequest = { readonly need: string; readonly without: string; readonly question: string };

/** `limen ask --kind request --need … --without … --question …`, each part one word as a shell reads it back. */
export function ownerRequest(request: OwnerRequest): string {
	const { need, without, question } = request;
	return limenCommand("ask", {
		flags: ["--kind", "request", "--need", need, "--without", without, "--question", question],
	});
}
