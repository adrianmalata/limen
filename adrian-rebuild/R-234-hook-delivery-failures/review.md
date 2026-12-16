<!-- PL: Recenzja R-234 (hooki dostarczania nazywają każdy błąd: wake, steering, finish i dostarczanie wake'ów).
Runda 1 (16.12, dzień, `limen-rebuild-123`): FAIL, AC-1–AC-6 spełnione, jedno znalezisko blokujące (steering może
zgubić przekazany steer, gdy zapis zachowanych błędów rzuci po przekazaniu) i cztery uwagi; poprawki w decyzjach 4–6
ticketu, robi je świeży implementer. Runda 2: PASS, znalezisko blokujące poprawione, trzy uwagi; dwie
przeniesione do notatki R-238, jedna poprawiona w `outcome.md`. Stan: zamknięta w rundzie 2. -->

# Review of R-234

## Round 1 (2026-12-16, by day, `limen-rebuild-123`)

- Before: `rebuild-implementer` → `BLOCKED` (synchronous steps and the Promise of `bestEffort`), answered by
  `ticket.md` → Decision 3 with a new `snapshot --git`; resumed → `DONE` with six deviations and two open points;
  `compare --git` → "within its limits". The main session's gate → exit 0 (`npm run check` 4378/4378, tools 872/872);
  `fails-before.mjs` → exit 0 (9 of 219 tests fail at `0caa3a6f`, `outcome.md` → `## Fails before`). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-6 met; one blocking finding, four notes; T-01, T-29, T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: the steering hook's `tool_result` handler awaits `keepFailures` after the walk has moved entries to `steer/delivered/`, so a failed write (the job's log that cannot be appended) throws, Pi drops the patch, and steers counted as delivered never reach the model; a throw of the walk after a hand-over loses them the same way | fix: `ticket.md` → Decision 4 |
| 2 | note · observed: Change 5's `observeAdvisories` test is missing (Deviation 5); the reason holds, so the guard around it is untested | unchanged: no deterministic test fails at `0caa3a6f` (`collectSweep` reads the record first); `outcome.md` → Open point 1 keeps it |
| 3 | note · observed: "after two unsuccessful attempts the claim stays blocked…" in `## Fails before` fails at `0caa3a6f` for its changed call (`recoverClaims(dir, UNWATCHED)`), not for a mechanism | fixed by the main session: `outcome.md` → `## Fails before` says so |
| 4 | note · observed: `bestEffortSync` with a throwaway list sink sorts errors by code in `notMigratedReason` (`hook/wake.ts:1846`) and `inboxEntry` (`hook/steering.ts:467`), which keeps them out of the scan | fix for `notMigratedReason`: `ticket.md` → Decision 5; `inboxEntry` unchanged, since an unreadable entry is a side failure the entry's rejection names in the job's log (R-053 Decision 7) |
| 5 | note · observed: the scan's `EEXIST` exemption reaches every catch, and the nine handlers it stopped counting in eight other files were not checked one by one | fix: `ticket.md` → Decision 6 |

## Round 2 (2026-12-16, by day, `limen-rebuild-123`)

- Before: a fresh `rebuild-implementer` (D-220 (4)) with the paths of `ticket.md`, `review.md`, `outcome.md` and
  round 1's diff → `DONE` (Decisions 4–6; Decision 6 needed no code: all nine `EEXIST` handlers guard an exclusive
  create); `compare --git` → "within its limits". The main session's gate → exit 0 (`npm run check` 4381/4381, tools
  872/872); `fails-before.mjs` → exit 0 (12 of 221 fail at `0caa3a6f`, the new steering test among them). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met, round 1's finding 1 fixed (the kept failures are written before a walk, and nothing after a
  hand-over throws past the patch); three notes, none blocking; T-29, T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: steering's timer adds a kept failure on every 500 ms walk with no check for a repeat, so a failure that lasts while no Pi event comes grows the list without bound, and `keepFailures` drains the copies one at a time | unchanged here: to `## Tickets` → the note of R-238 (D-092), with `outcome.md` → Open point 3, since one change of how a side failure is recorded once (`recordSideFailure`'s order, shared with `hook/communication.ts`, which R-238 takes) settles both; the growth needs a failure that repeats while no event comes |
| 2 | note · guessed: two `keepFailures` calls at once could both record one failure, if Pi runs `tool_result` handlers of parallel tool calls at once | unchanged: to the same note of R-238, which checks Pi's order first |
| 3 | note · observed: `test/job/record.test.ts`'s "the migration check throws a failure of the listing other than a missing jobs folder" fails at `0caa3a6f` only for its import | fixed by the main session: `outcome.md` → `## Fails before` says so |
