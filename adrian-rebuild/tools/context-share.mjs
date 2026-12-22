/* PL: Ostrzeżenie o zapełnieniu kontekstu bieżącej sesji Claude Code (D-301 (2)): czyta udział, który linia statusu
   Adriana zapisuje w `~/.claude/context/<id sesji>.json` (D-033), i od 40 % przypomina o przekazaniu w najbliższym
   bezpiecznym punkcie, a od 50 % o przekazaniu od razu (D-167). Woła je check.mjs, który biegnie przed każdym commitem;
   ostrzeżenie nie zmienia jego kodu wyjścia. Stan: działa; test w test-context-share.mjs. */
import { readFileSync } from "node:fs";
import { join } from "node:path";

/** D-167's band: a session hands over at a safe point from the first share on, and at once from the second. */
const SAFE_POINT = 40;
const NOW = 50;

/**
 * The warning for the session `session` of the account whose home is `home`, or undefined below the band and outside a
 * session. A share that cannot be read is a warning too: the bound was passed unseen because nobody read this file.
 */
export function contextWarning({ session, home }) {
	if (!session) {
		return undefined;
	}
	const file = join(home, ".claude", "context", `${session}.json`);
	let used;
	try {
		used = JSON.parse(readFileSync(file, "utf8")).context_used_percentage;
	} catch (error) {
		return `warning: context share unread: ${file}: ${error.message}`;
	}
	if (typeof used !== "number") {
		return `warning: context share unread: ${file} holds no number in context_used_percentage`;
	}
	const share = `context at ${Math.floor(used)} %`;
	if (used >= NOW) {
		return `WARNING: ${share} of the session: hand over now, at the nearest safe point, and start no new work (D-167)`;
	}
	return used >= SAFE_POINT ? `warning: ${share} of the session: hand over at the next safe point (D-167)` : undefined;
}
