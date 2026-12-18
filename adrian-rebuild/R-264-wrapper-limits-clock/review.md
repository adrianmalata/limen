<!-- PL: Recenzja R-264 (limity wrappera i łaska TERM na zegarze z R-258). Runda 1 (18.12): FAIL, jedno znalezisko
blokujące: trzy przepisane testy łaski przechodzą także przed zmianą, więc nie dowodzą zegara; do poprawy w rundzie 2
razem z uwagą o scope Checka przy awarii zegara i testami ścieżek awarii zegara. Runda 2: PASS, sześć uwag (trzy
potwierdzają poprawki), żadna do poprawy. Stan: zamknięta w rundzie 2. -->

# Review of R-264

## Round 1 (2026-12-18, `limen-rebuild-128`)

- Before: `rebuild-implementer` → `BLOCKED` on AC-2 (Decision 4), resumed → `DONE` with six deviations and five open
  points; `compare --git` → "within its limits". The main session's gate → exit 0, tests 4595/4595, tools 873/873.
  `fails-before.mjs` → exit 0 (14 failed and 6 cancelled of 373 at `a4433467`; `test/clock.test.ts`'s process, which
  did not end at HEAD, ended by the main session after 68 minutes). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **FAIL**: AC-1–AC-7 met, AC-8 not met; one blocking finding, four notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: the grace tests `test/runtime/wrapper.test.ts:769`, `test/cli/stop.test.ts:216` and `test/job/criteria-runs.test.ts:298` pass at `a4433467` (HEAD's real 10 s grace fits their 20 s bounds), so none proves the grace runs on the clock | fix in round 2 (Decision 5 (a)) |
| 2 | note · proven: a clock that fails during a criteria run's grace leaves the Check's scope unended (`endOf` throws before `platform.endScope`) | fix in round 2 (Decision 5 (b)): a test-mode path, but it contradicts the ticket's own rule that a failing clock ends the bound at once |
| 3 | note · proven: `manualClock().fail` is called by no test; the clock-failure paths of Decision 3 (a) have no test at most owners | fix in round 2 for this ticket's own sites (Decision 5 (c)); the egress proxy's four timers go to `outcome.md` → Open points (D-092) |
| 4 | note · observed: `seat/egress-proxy.ts` changed outside the ticket's file list | unchanged: forced by Decision 3 (a)'s required `failed`, declared as deviation 1 |
| 5 | note · observed: a standing clock keeps one stall sample per tick (tests only) | unchanged: `outcome.md` → Open point 3 keeps it; on the seat the window trims the samples |

## Round 2 (2026-12-18, `limen-rebuild-128`)

- Before: a fresh `rebuild-implementer` with `ticket.md` (Decision 5), `review.md`, `outcome.md` and round 1's diff →
  `DONE` with five more deviations (8–12) and three more open points; deviation 8 recorded as Decision 6. `compare --git`
  → "within its limits". The main session's gate → exit 0, tests 4600/4600, tools 873/873. `fails-before.mjs` → exit 0
  (18 failed and 6 cancelled of 374 at `a4433467`; `test/clock.test.ts`'s process again ended by the main session once
  it was the last file running). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → consistent. Verdict
  **PASS**: AC-1–AC-8 met; six notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: Decision 5 (a) fixed: the three grace tests break the clock after the TERM's sign and fail at `a4433467` on that assertion alone | unchanged: a confirmation |
| 2 | note · proven: Decision 5 (b) fixed: `endOf` ends the scope whatever the grace gives (Decision 6), with a test | unchanged: a confirmation |
| 3 | note · proven: Decision 5 (c) fixed: clock-failure tests at the reaper, `--prepare` and the research runner; the egress proxy's timers in Open point 6 | unchanged: a confirmation |
| 4 | note · proven: the new Check grace test still waits the Check's real 1 s limit (L7) | to R-265 → `## Decisions` 1: R-265 owns L7 and moves this test onto the clock with the others |
| 5 | note · proven: a reap or a stop whose clock fails sends no KILL; deviation 6's "never lengthens a bound" does not hold for the reaper | unchanged: test mode only (a file clock exists only there); `outcome.md` → Open point 8 keeps it, and no planned ticket rewrites the reaper (D-092) |
| 6 | note · observed: the stop and environment tests assert the grace's clock failure beside their own subject | unchanged: Decision 5 (a) ordered it, and each fails before on that field alone (T-29) |
