<!-- PL: Recenzja zmiany `night.mjs` według D-212 (zmienna BASH_MAX_TIMEOUT_MS=1800000 dla nocnego `claude -p`).
Runda 1 (4.12): PASS, AC-1–AC-3 spełnione, trzy uwagi bez blokujących; jedna (linie komentarzy szersze niż 120
znaków) poprawiona przez sesję główną jako F1, co według D-053 (2) daje rundę 2. Runda 2: PASS, trzy uwagi;
szeroką linię prozy w ticket.md poprawiła sesja główna bez kolejnej rundy. Stan: recenzja zamknięta. -->

# Review of the night's Bash limit (D-212)

## Round 1 (2026-12-04, by day, `limen-rebuild-75`)

- Before: the main session wrote the test first and ran it against `d0db20c`'s `night.mjs` (44 tests, 43 pass, the one
  D-212 test fails with `actual: '600000', expected: '1800000'`), then the change; AC-1 (44/44), AC-2 (Biome on
  `adrian-rebuild/tools`, `check.mjs` 0 errors) and AC-3 (exit 0); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high` with `ticket.md`, the diff from `review-guard.mjs diff` and `taste.md`;
  `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-3 met; three
  notes, none blocking; T-29, T-30 and T-13 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the reviewer ran the new test against `d0db20c`'s `night.mjs` in its scratchpad: 43 pass, 1 fail, only D-212, `'600000' !== '1800000'` | no change: confirms the main session's run before the change |
| 2 | note · proven: comment lines the diff made wider than Biome's `lineWidth` of 120 (`night.mjs:6`, 212; `test-night.mjs:7`, 184; `:36`, 125), which Biome does not check | fixed as F1 (`ticket.md` → Decision 2), with the fake `claude`'s record line and the D-212 test's name; a round of its own (D-053 (2)) |
| 3 | note · observed: the scope matches `## Change` 1–3, `BASH_DEFAULT_TIMEOUT_MS` unset, the runner's value overrides an inherited one | no change |

## Round 2 (2026-12-04, by day, `limen-rebuild-75`)

- Before: F1 made (`ticket.md` → Decision 2); AC-1 (44/44), AC-2 (Biome, `check.mjs` 0 errors) and AC-3 again; a new
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1–AC-3 met; three notes, none blocking; T-29, T-30, T-13 and T-10 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: F1 is complete; every line still over 120 was over 120 at `d0db20c` (the D-026 test's name moved unchanged) | no change |
| 2 | note · proven: `ticket.md` fact 4 is one line of 136 characters | fixed by the main session, prose of the ticket only (D-053 (2)) |
| 3 | note · observed: one mechanism per test; the runner's value overrides an inherited one; the night's `timeout` of 1800000 ms is prose, which no code inside a session can enforce (Risk 2, Out of scope 1: a missing `timeout` fails loudly at 120 s) | no change |
