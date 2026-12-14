<!-- PL: Recenzja R-146 (`limen forecast`). Runda 1 (14.12, dzień): FAIL, kryteria AC-1–AC-5 spełnione, jedno
znalezisko blokujące (prognoza gubi bez śladu rekordy i pliki pytań, których nie odczytała, wbrew T-01) i cztery uwagi;
poprawki jako Decyzje 4–6 ticketu dla świeżego implementera. Runda 2: PASS, trzy uwagi do otwartych punktów i do
notatek R-248. Stan: zamknięta w rundzie 2. -->

# Review of R-146

## Round 1 (2026-12-14, by day)

- Before: `rebuild-implementer` → `BLOCKED` on two basenames (`ticket.md` → Decision 3), resumed → `DONE`; `compare
  --git` → "within its limits". The main session staged the four new files. The gate → exit 0 (4226/4226, tools
  872/872). `fails-before.mjs` with `test/cli/forecast.test.ts` and `test/job/forecasting.test.ts` → exit 0: 11 of 11
  tests fail at HEAD. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-5 met (the golden percentiles checked by an independent run); one blocking finding, four
  notes; T-29, T-30, T-40, T-41, T-04, T-10, T-25, T-26 and T-02 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: the forecast drops `readStatistics`' `skipped` and names none of it, so a question file that does not parse makes an owner wait look known and smaller (T-01) | fix: Decision 4 |
| 2 | note · observed: the simulation counts lands per day and the target counts tickets, so a ticket landed several times (`--keep-open`) shortens the forecast | fix: Decision 5, since the round changes the code anyway and the history should count what the target counts |
| 3 | note · observed: `READ_WAITS` gains `src/spec/ticket-moves.ts`, a module exemption Decision 3 does not list | no change: the forecast reaches only the lane listing there, which takes no lock; the module's one wait is `renumberOperation`'s commit, which the entry names (outcome Deviation 1) |
| 4 | note · observed: the unit test of the 10,000 trials asserts the count, the determinism and the percentiles, three reasons to fail | fix: Decision 6 (T-29 (3)) |
| 5 | note · guessed: `Math.min(...)` and `Math.max(...)` over every land would throw on about 10^5 lands | no change: no project's history is near that size, and the reviewer could not prove it reachable |

## Round 2 (2026-12-14, by day)

- Before: a fresh `rebuild-implementer` with `ticket.md` (Decisions 4–6), `review.md`, `outcome.md` and the diff →
  `DONE`; the main session had taken the new files out of the index before round 2's snapshot (D-271), and `compare
  --git` → "within its limits". The main session staged them again. The gate → exit 0 (4230/4230, tools 872/872).
  `fails-before.mjs` with the two new test files → exit 0: 12 of 12 tests fail at HEAD. Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-5 met; three notes, none blocking; T-29, T-30, T-40, T-41, T-18, T-01, T-04, T-10, T-25, T-26
  and T-02 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `FORECAST_NO_HISTORY` counts only the lands it parsed and names no damaged record, though its message points at `limen stats`, which does | to `outcome.md` → Open points (D-092: rounds spent, no ticket rewrites the forecast) |
| 2 | note · observed: the forecast drops `readTickets`' diagnostics, so a malformed `milestone:` or `estimate:` leaves a ticket out without a trace, as `limen board` does | to `outcome.md` → Open points (D-092), beside `limen board`'s same read |
| 3 | note · observed: the generator's unit test asserts three properties in one comparison (T-29 (3)) | to R-248's notes (D-092): R-248 splits the named tests that check more than one mechanism |
