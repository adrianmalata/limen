<!-- PL: Recenzja ticketu R-116 (kontrakty mostu i Pi nazywają swoją porażkę; wiadomość Pi deklarowana raz w adapterze).
Runda 1 (30.11, dzień): PASS, kryteria AC-1–AC-11 spełnione, trzy uwagi bez znaleziska blokującego; dwie (brak testu
nowych odmów strażnika adaptera, mylący `next` przy `BRIDGE_UNMAPPED`) idą do poprawki jako F1–F2 w decyzjach 3–4
`ticket.md`, jedna (`described` nazywa sprawdzenie) zostaje bez zmiany z powodem. Runda 2: PASS, jedna uwaga
(numery linii w `outcome.md`) poprawiona przez sesję główną. Stan: recenzja zamknięta po dwóch rundach. -->

# R-116 review

## Round 1 (2026-11-30, by day)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session's `gate.mjs --out
  node_modules/.rebuild-review/R-116.gate` → exit 0, 1629/1629 (377.9 s); `fails-before.mjs --out
  node_modules/.rebuild-review/R-116.fails` → exit 0 (five new tests fail at `HEAD`, 70 of 76 pass).
- Reply: `rebuild-reviewer` with the ticket, `node_modules/.rebuild-review/R-116.diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-11 met; three notes, no blocking finding. Taste questions: T-29, each new test of a
  changed mechanism fails at `HEAD` for one reason, and the `eventsFit` and first-turn tests are coverage tests that
  pass there, as the ticket expects; T-30, the comments give the reason the first user record is the context message
  alone (D-148, E-23) and point to Pi's source lines, which the reviewer checked.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the adapter's guards now refuse a present non-string `summary`, `toolCallId`, `toolName`, or a part's `id` or `name` (Deviation 2), with no test | fix: F1 (`ticket.md` → Decision 3), a guard test in `test/runtime/pi-api.test.ts` that fails at `HEAD` (T-28 (4)) |
| 2 | note · observed: `BRIDGE_UNMAPPED` gets the Pi file's `next`, "check that <pi> is a whole Pi session", though an image prompt comes from a whole file | fix: F2 (Decision 4), the view's error names the finding to record (D-119) and the same contract; its test asserts the `next` |
| 3 | note · observed: `described` names the identifier a diagnostic marks (Deviation 1), which Change 3 does not list | no change (Decision 5): Change 4's line that names `eventsFit` needs it, and its only callers are tests |

A round of fixes follows (code and tests, D-053 (2)): the implementer resumed with `SendMessage`, by day.

## Round 2 (2026-11-30, by day)

- Before: the resumed `rebuild-implementer` finished with `DONE`; `review-guard.mjs compare --git` (a new snapshot after
  the main session's edits of `ticket.md` and `review.md`, D-035) → "within its limits", exit 0. The main session's gate
  → exit 0, 1630/1630 (380.3 s); `fails-before.mjs` → exit 0 (six tests fail at `HEAD`, F1's guard test among them).
- Reply: `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-11 met; one note. Taste questions: T-29, F1's test checks one mechanism and fails at
  `HEAD` only at its refusals, and the `BRIDGE_UNMAPPED` test failed on the round-1 tree only on its `next`; T-30, the
  new comment gives the reason for the separate `next`.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `outcome.md` cites the two first-turn tests at `:169` and `:185`, which F2's three lines moved to `:172` and `:188` | fix, by the main session in `outcome.md` (D-053 (2)) |

The round is closed by the main session's own fix of `outcome.md`, with no further round (D-053 (2)).
