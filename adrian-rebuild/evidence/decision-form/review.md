<!-- PL: Recenzja zmiany hooka tools/decision-guard.mjs według D-163 (forma pytania o decyzję: nowy wpis
`.night/questions.md` po angielsku i ostatnia wiadomość tury z linią `Pełna odpowiedź:` w zdarzeniu Stop, po polsku).
Runda 1 (1.12 rano, recenzent na effort high, D-177): PASS, kryteria AC-1–AC-4 spełnione, cztery uwagi bez
blokujących; trzy stają się poprawkami F1–F3 (test D-083 z jednym powodem blokady, wskazania na ticket ze ścieżką,
błąd wewnętrzny gałęzi Stop ostrzega zamiast blokować), jedna zostaje jako ryzyko przyjęte w tickecie. Runda 2:
PASS, pięć uwag; jedna (polecenie odtworzenia F3 wskazuje nadpisany diff) poprawiona w outcome.md bez kolejnej rundy.
Stan: zamknięta po dwóch rundach; hook Stop czeka na wpis Adriana w settings.local.json. -->

# Decision form review

## Round 1 (2026-12-01, by day)

- Before: `rebuild-implementer` ended `DONE` (no `BLOCKED`; 74 tool calls, 1,003 s, 241,954 tokens by the harness's
  count); `review-guard.mjs compare --git node_modules/.rebuild-review/decision-form.git <ticket.md>` → "the
  implementer's run is within its limits", exit 0. The main session ran `node --test
  adrian-rebuild/tools/test-decision-guard.mjs` → exit 0 (90/90); AC-2, the same file against a copy of `HEAD`'s tool
  in a temporary folder → exit 1, tests 90, pass 63, fail 27; `check.mjs` and `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0.
- Reply: `rebuild-reviewer` at effort `high` (D-177) with the ticket, `node_modules/.rebuild-review/decision-form.diff`
  and `taste.md`: 9 tool calls, 124 s, 62,363 tokens; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-4 met; four notes, no blocking finding. Taste questions: T-29, each new test fails at
  `HEAD` for one reason, the changed D-083 test excepted (note 1); T-30, the comments give their reasons, the ticket
  pointers excepted (note 2); T-25, one form rule for both languages and one module for both events; T-13, Polish
  labels to Adrian, English in `questions.md` and in the hook's own messages; T-01, an unreadable `questions.md` other
  than a missing one blocks with its code.

Notes and what the main session does with each:
1. (proven) The existing test "D-083: a write of questions.md without a search is blocked" now exits 2 for two
   reasons: its fixture's `## Q-36 R-033 Alerts` is a new entry with no form, so it would pass if the search check on a
   `Write` broke. Fix F1: its fixture entry is well-formed, so only the missing search blocks it.
2. (proven) Three comments point at "`ticket.md` → Decisions N" with no folder, which does not resolve among the 45
   folders of `evidence/` (T-30 (1)). Fix F2: they name `evidence/decision-form/ticket.md`.
3. (observed) An internal error of the `Stop` branch exits 2 through the shared handler, so it would block every stop up
   to Claude Code's cap of 8 instead of once (`outcome.md` → Open point 3). Fix F3: Decision 6's rule ("what the model
   cannot fix passes with a warning") holds for it too: an error thrown while the `Stop` branch checks a message exits
   0 with a `systemMessage` naming the error, with a test; an input that is not JSON still exits 2 (Decision 6).
4. (observed) An entry whose `Q-<n>` is already on disk is not checked again, also when rewritten; `## Risk` accepts it.
   No change.

Fixes F1–F3 go to the same `rebuild-implementer`, resumed (`ticket.md` → Decision 7); the review runs again.

## Round 2 (2026-12-01, by day), the last round of fixes

- Before: the same `rebuild-implementer`, resumed, made F1–F3 (`ticket.md` → Decision 7; F3's test failing first
  against round 1's tool; 42 tool calls, 261 s, 280,967 tokens); `review-guard.mjs compare --git` → "the implementer's
  run is within its limits", exit 0. The main session ran the test file → exit 0 (91/91); AC-2 against a copy of
  `HEAD`'s tool → exit 1, tests 91, pass 63, fail 28; `check.mjs` and Biome on `adrian-rebuild` → exit 0.
- Reply: `rebuild-reviewer` at effort `high`: 9 tool calls, 69 s, 64,017 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-4 met; five notes, no blocking finding. Taste questions: T-29, T-30, T-25, T-13, T-01 yes;
  T-38 not touched.

Notes and what the main session does with each:
1–3. (proven) F1, F2 and F3 are made without regressions. No change.
4. (proven) `outcome.md`'s command that rebuilds round 1's tool applies `node_modules/.rebuild-review/decision-form.diff`,
   which round 2's `diff --out` overwrote with the round-2 diff, so it no longer reproduces the recorded result. Fixed by
   the main session in `outcome.md` (the result stands as recorded; the file then held round 1's diff), with no further
   round (D-053 (2): a `PASS` whose fix touches only `outcome.md`).
5. (observed) An error of `warn` itself, or before the dispatch, still exits 2 through the shared handler; `outcome.md`
   → Open point 3 records it, outside F3's wording. No change.

The review is closed after two rounds.
