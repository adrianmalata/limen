/* PL: Test generatora taste-digest.mjs (D-220 (3)); jeden test sprawdza jeden mechanizm (T-29). Pokrywa: skrót
   zawiera tytuł reguły T-NN i każde jej pole poza `Why` i `Source` (z liniami kontynuacji), pomija część A i bloki
   części B, które nie są regułami, otwiera się polskim streszczeniem, a polecenie z `--out` zapisuje skrót
   `taste.md` repozytorium i bez `--out` kończy się kodem 2. Stan: działa. */
// Usage: node --test adrian-rebuild/tools/test-taste-digest.mjs
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, test } from "node:test";
import { digest } from "./taste-digest.mjs";

const ROOT = resolve(import.meta.dirname, "../..");
const TOOL = resolve(import.meta.dirname, "taste-digest.mjs");
const work = mkdtempSync(join(tmpdir(), "taste-digest-"));
after(() => rmSync(work, { recursive: true, force: true }));

const TASTE = `<!-- PL: Rubryka. -->

# Taste

## Part A: Author's taste

### T-99 Not a rule of Part B
- Rule: stays out.

## Part B: Adrian's taste

Intro text.

### T-01 Errors never vanish
- Rule: An error propagates,
  with a message.
- Shape of the best-effort function: \`bestEffort(sink)\`.
- Why: the author swallows errors,
  in 40 places.
- Check: a script in \`npm run check\`,
  and a test.
- Source: interview round 1.

### T-02 Exit codes are failure classes
- Rule: 0 success.
- Why: tell a refusal from a failure.
- Check: a test per path.
- Source: interview round 1.
- Where the code is set (2026-11-18): only the wrapper.

### Facts from the open questions
- Slowing Adrian down today: the long time.
`;

test("the digest holds each rule's title and every field but Why and Source, with their continuation lines", () => {
	const text = digest(TASTE);
	assert.ok(
		text.includes(
			"### T-01 Errors never vanish\n- Rule: An error propagates,\n  with a message.\n" +
				"- Shape of the best-effort function: `bestEffort(sink)`.\n- Check: a script in `npm run check`,\n  and a test.\n",
		),
		text,
	);
	assert.ok(
		text.includes(
			"### T-02 Exit codes are failure classes\n- Rule: 0 success.\n- Check: a test per path.\n" +
				"- Where the code is set (2026-11-18): only the wrapper.\n",
		),
		text,
	);
	assert.doesNotMatch(text, /Why:|Source:|swallows|in 40 places/);
});

test("the digest leaves out Part A and the blocks of Part B that are no rules", () => {
	assert.doesNotMatch(digest(TASTE), /T-99|stays out|Facts from|Slowing|Intro text/);
});

test("the digest opens with its Polish summary and a heading", () => {
	assert.match(digest(TASTE), /^<!-- PL: [\s\S]*?-->\n\n# Taste digest\n\n/);
});

test("the command writes the digest of the repository's taste.md to --out", () => {
	const out = join(work, "digest.md");
	const written = spawnSync(process.execPath, [TOOL, "--out", out], { cwd: ROOT, encoding: "utf8" });
	assert.equal(written.status, 0, written.stderr);
	assert.equal(readFileSync(out, "utf8"), digest(readFileSync(join(ROOT, "adrian-rebuild/taste.md"), "utf8")));
});

test("the command without --out is a usage error, exit 2", () => {
	const bare = spawnSync(process.execPath, [TOOL], { cwd: ROOT, encoding: "utf8" });
	assert.equal(bare.status, 2);
	assert.match(bare.stderr, /usage: node adrian-rebuild\/tools\/taste-digest\.mjs --out <file>/);
});
