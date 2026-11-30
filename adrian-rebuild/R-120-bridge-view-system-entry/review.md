<!-- PL: Recenzja ticketu R-120 (widok bridge'a zatrzymuje końcowy ciąg na wpisie `system` Pi i deklaruje odpowiedź
Claude Code `No response requested.`). Runda 1 (30.11, dzień): PASS, kryteria AC-1–AC-10 spełnione, trzy uwagi bez
znaleziska blokującego; martwy warunek `text.length > 0` i jedno zdanie komentarza `restart` idą do poprawki jako F1–F2
(decyzja 1), kolejność wiadomości w teście (e) zostaje bez zmiany z powodem, a brak testu kontraktu seata na kształcie
pierwszej tury trafia do notatek R-116. Runda 2: PASS, jedna uwaga (zły numer linii testu (e) w `outcome.md`
i w tym pliku) poprawiona przez główną sesję bez kolejnej rundy. Stan: recenzja zamknięta po dwóch rundach. -->

# R-120 review

## Round 1 (2026-11-30, by day)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "within its
  limits", exit 0. The main session's `gate.mjs --out node_modules/.rebuild-review/R-120.gate` → exit 0, 1618/1618
  (358.2 s); `fails-before.mjs --out node_modules/.rebuild-review/R-120.fails` → exit 0 (4 of 85 fail with the new
  fake over `HEAD`; the implementer's run with `HEAD`'s fake, 8 of 85; `outcome.md` → `## Fails before`).
- Reply: `rebuild-reviewer` with the ticket, `node_modules/.rebuild-review/R-120.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; three notes, no blocking finding. Taste questions: T-29, each test fails for one
  reason, (b) and (c) pass at `HEAD` by design as the rule's limits, and (e)'s stop at the `system` entry is its
  precondition; T-30, the comments say why and every cited ID resolves, with one sentence of `restart`'s comment that
  reads as if the bridge sent Claude Code's reply.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: test (e) puts Pi's `system` entry after the compaction summary (`test/runtime/bridge-view.test.ts:177`), while Pi's compacted context keeps the entry before the summary (`session-manager.js:189`), so a new entry after it comes only when the prompt sections change | no change: the rule (e) checks, that a `system` entry ends the run and a history ending in a user record gets Claude Code's reply in `restart`, does not depend on where Pi puts the entry; a `restart` history can end in a user record only after such a second entry, which is `outcome.md` → Open point 2's unchecked case, and the point names (e)'s order |
| 2 | note · proven: `last.text.length > 0` in `rebuiltHistory` (`src/runtime/bridge-view.ts:317`) never fails, since `storedText` gives every user record text (`[empty]` or `[image]`, `:466-471`) and a summary record always has text | fix: F1 (`ticket.md` → Decision 1): the condition goes, and the comments state the rule as "the last record is a user record" (radical Clean Code; z. 14: the code states no case that cannot occur) |
| 3 | note · observed: no test runs `seat/bridge-contract.ts` on the first-turn shape that failed in step 4.1 (`test/seat/bridge-contract.test.ts:27-34` has no context message and no `system` entry), and its comments still call the first user record the call's "prompt" (`:2-4`, `:67-69`) | no change here (Out of scope: the contract is R-116's): `plan.md` → `## Tickets` → the notes, R-116 (D-092), and `outcome.md` → Open point 1 names the missing test |
| T-30 | the sentence of `restart`'s comment (`src/runtime/bridge-view.ts:295-299`) lists Claude Code's reply among what the bridge sends | fix: F2 (`ticket.md` → Decision 1) |

A round of fixes follows (code, D-053 (2)): the same `rebuild-implementer`, resumed by day with `SendMessage`.

## Round 2 (2026-11-30, by day)

- Before: the resumed `rebuild-implementer` made F1–F2 (`DONE`; no test changed; AC-1–AC-4's four files 114/114);
  `review-guard.mjs compare --git` → "within its limits", exit 0. The main session's `gate.mjs --out
  node_modules/.rebuild-review/R-120.gate` → exit 0, 1618/1618 (356.2 s); `fails-before.mjs --out
  node_modules/.rebuild-review/R-120.fails` → exit 0, 4 of 85 fail, as in round 1.
- Reply: `rebuild-reviewer` with the ticket, the new `node_modules/.rebuild-review/R-120.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-10 met; one note, no blocking finding. Taste questions: T-29, no test changed and each
  fails for one reason; T-30, the changed comments give their reasons (E-23, `storedText`, the unseen tool-result
  case), and `restart`'s comment puts Claude Code's reply in a sentence of its own, as F2 asks.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `outcome.md` → Open point 2 and this file's Round 1, note 1 cited test (e)'s order at `test/runtime/bridge-view.test.ts:361` (round 1's reviewer's line); the line is `:177` | fixed by the main session in both files (they are only `outcome.md` and `review.md`, D-053 (2)); no further round |

The review is closed after two rounds.
