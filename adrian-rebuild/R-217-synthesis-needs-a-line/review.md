<!-- PL: Recenzja R-217 (wynik syntezy bez żadnej linii rozbieżności nie jest syntezą; rekord, nagłówek zapisanej oceny i
oba budzenia mówią „no divergence line”). Runda 1 (12.12, dzień): PASS, kryteria AC-1–AC-5 spełnione, trzy uwagi bez
blokady, każda bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-217

## Round 1 (2026-12-12, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". The gate's first run → exit 1 with
  every test passing (4162/4162, tools 869/869), only for D-105's new ignored file
  `adrian-rebuild/.night/sheets/Q-173.md`, which the main session copied there during the run; its second run, with
  the tree untouched → exit 0 (4162/4162, tools 869/869). `fails-before.mjs` → exit 0: 6 of 110 tests of the 5 changed
  files fail at HEAD. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-5 met (AC-1 110/110 run by the reviewer); three notes, none blocking; T-18, T-29, T-30 and
  T-35 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: five test files outside the criteria read the changed modules; all pass (140/140) | no change: it confirms no other fixture relied on the zero count |
| 2 | note · observed: a bad `line` still gets the integer message, since `brokenOf` is tried last in the nested `either` | no change: it confirms damaged records are reported as before |
| 3 | note · observed: each of the six tests fails before the change for the one reason the ticket names | no change: it confirms `## Fails before` |
