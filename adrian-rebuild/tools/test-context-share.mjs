/* PL: Test ostrzeżenia o zapełnieniu kontekstu sesji (D-301 (2)): progi 40 i 50 %, brak pliku, zły plik i brak
   identyfikatora sesji, na folderze tymczasowym; oraz że check.mjs pisze ostrzeżenie na stderr i nie zmienia przez nie
   stdout ani kodu wyjścia. Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-context-share.mjs   (run from the repository root)
import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, test } from "node:test";
import { contextWarning } from "./context-share.mjs";

const home = mkdtempSync(join(tmpdir(), "context-share-"));
after(() => rmSync(home, { recursive: true, force: true }));
const folder = join(home, ".claude", "context");
mkdirSync(folder, { recursive: true });

/** The warning of a session whose status line wrote `text`. */
function warningOf(text) {
	writeFileSync(join(folder, "session.json"), text);
	return contextWarning({ session: "session", home });
}
const share = (percentage) => warningOf(JSON.stringify({ context_used_percentage: percentage }));

test("D-301 (2): below 40 % there is no warning", () => {
	assert.equal(share(39.9), undefined);
});

test("D-301 (2): from 40 % the warning asks for a handover at the next safe point", () => {
	assert.match(share(40), /^warning: context at 40 % .*next safe point.*D-167/);
	assert.match(share(49.9), /^warning: context at 49 % .*next safe point/);
});

test("D-301 (2): from 50 % the warning asks for a handover now", () => {
	assert.match(share(50), /^WARNING: context at 50 % .*hand over now.*D-167/);
	assert.match(share(63), /^WARNING: context at 63 % /);
});

test("a session whose share cannot be read is told so, since a silent miss would look like a low share", () => {
	assert.match(contextWarning({ session: "absent", home }), /^warning: context share unread: .*absent\.json/);
	assert.match(warningOf("{"), /^warning: context share unread: /);
	assert.match(share("63"), /^warning: context share unread: /);
	assert.match(share(null), /^warning: context share unread: /);
});

test("outside a Claude Code session there is no warning", () => {
	assert.equal(contextWarning({ session: undefined, home }), undefined);
	assert.equal(contextWarning({ session: "", home }), undefined);
});

test("check.mjs prints the warning on stderr, and its stdout and exit code are those of a run without it", async () => {
	share(63);
	const check = (session) => {
		const { CLAUDE_CODE_SESSION_ID: _own, ...env } = process.env;
		const own = session === undefined ? {} : { CLAUDE_CODE_SESSION_ID: session };
		return new Promise((done) => {
			execFile(
				process.execPath,
				["adrian-rebuild/tools/check.mjs"],
				{ env: { ...env, ...own, HOME: home }, maxBuffer: 16 * 1024 * 1024 },
				(error, stdout, stderr) => done({ code: error?.code ?? 0, stdout, stderr }),
			);
		});
	};
	const [without, warned] = await Promise.all([check(undefined), check("session")]);
	assert.equal(warned.code, without.code);
	assert.equal(warned.stdout, without.stdout);
	assert.equal(warned.stderr, `${without.stderr}${contextWarning({ session: "session", home })}\n`);
});
