<!-- PL: Recenzja R-252 (zamknięcie hooka wake czeka na ostatni przegląd). Runda 1 (17.12, sesja dzienna
limen-rebuild-126): PASS, trzy uwagi bez znaleziska blokującego; uwaga o pięciu testach wake'a z uszkodzonym
`progress.json` idzie do notatki R-082, dwie pozostałe bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-252

## Round 1 (2026-12-17, `limen-rebuild-126`)

- Before: `rebuild-implementer` → `DONE` with two deviations and three open points; `compare --git` → "within its
  limits". The main session's gate: the first run → exit 1 (4563 of 4564, `WRAPPER_NOT_READY` in
  `test/cli/status.test.ts`), measured and settled as `ticket.md` → Decision 1; the run after it → exit 0, tests
  4564/4564, tools 872/872. `fails-before.mjs` → exit 0 (1 of 73 fails at `22dac273`, the A-118 test). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-5 met; three notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `hookSettled` takes `hook.sweepRun` once, enough only because `runSweep`'s `finally` starts a follow-up sweep only while `hook.active`, which `retire` clears before; a later change that re-arms a sweep after `retire` would bring the late write back with no test failing | unchanged: the comments of `sweepRun` and `hookSettled` state that order, and A-118's test fails on any late write of the sweep it holds |
| 2 | note · observed: the shutdown waits for the sweep with no bound of its own, so a step that hangs would hold the end of Pi's session (E-22) | unchanged: the ticket's Risk accepts it, the sweep's steps keep their own timeouts, and `outcome.md` → Unmeasured names the seat's wait |
| 3 | note · proven: `outcome.md` → Open point 1 holds: five wake tests write `progress.json` without `lastTool`, so each sweep writes a damage where the test means a valid running job; it needs a route beyond `outcome.md` | to R-082's note of the tests' waits as item (5) (D-092): R-082 takes the other fixture and wait notes of `test/` |
