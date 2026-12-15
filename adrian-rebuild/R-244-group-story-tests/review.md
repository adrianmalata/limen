<!-- PL: Recenzja R-244 (historia grup w `cli/group`, `cli/spawn`, `cli/old-names`, `hook/group-peer` i
`hook/fixed-text`, ze znakiem czekania na blokadę z Decyzji 4). Runda 1 (15.12, dzień): PASS, kryteria AC-1–AC-10
spełnione, cztery uwagi bez blokujących. Uwaga 1 (luka skanu zapisu dla `appendFile`) idzie do notatek R-240, uwaga 4
(czekanie bez własnego limitu) do notatek R-246; uwagi 2 i 3 bez zmian, z powodami. Stan: zamknięta w rundzie 1. -->

# Review of R-244

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `BLOCKED` on Decision 3 (no sign that a launch waits for the launch lock), settled
  by the main session as Decision 4 (a) from D-029, T-03 and T-31 (4), not asked; `compare --git` → "within its
  limits", a new `snapshot --git` after the change of `ticket.md`, the same implementer resumed → `DONE`; `compare
  --git` → "within its limits". `fails-before.mjs test/lock.test.ts test/structure.test.ts` → exit 0 (4 of 121 tests
  fail at HEAD: the two tests of the sign and the two T-29 scans); the gate → exit 0 (4293/4293, tools 872/872). Then
  `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-10 met (the fifteen s8 tests in the files of Decision 1, `:186` renamed by Decision 3; no
  test reads another's state, only two `describe` `before`s share a run their tests read; every wait through `until`,
  `within`, `release`, `waitJob`, a test signal or an `r+` FIFO; three files open with one line; the lock and config
  tests pass); four notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the sign is written with `appendFile`, which the T-25 write scan (`WRITE_PRIMITIVES`) does not see, as two job logs are | to R-240's notes (D-092; T-25): R-240 sets every ratchet of `test/structure.test.ts` and decides whether an append counts |
| 2 | note · observed: `// regression: b62b837` and "it once failed after 10 seconds" stay above `:186`, which no longer waits 10 s | no change: the test still guards `b62b837`'s fix, that a sibling launch queues behind a held launch lock instead of failing, now proven by order (Decision 3, 4); the sentence is the history of that failure, and true |
| 3 | note · observed: if `plant()` throws in a `describe`'s `before`, `after(() => p.cleanup())` throws a TypeError that hides the first error | no change: refuted by a run (node 24, a scratch test with a throwing `before` and that `after`): `node --test` reports the `before`'s error on the suite and cancels its tests, and shows no TypeError, so nothing is hidden |
| 4 | note · observed: `heldCoordinator().end` waits for the session's exit with no bound of its own, only the test's timeout | to R-246's notes (D-092; T-31 (4)), with `outcome.md`'s open point, as R-243's `runCoordinator` bound |
| T-29, T-30 | answers: each test failing before fails for one reason; the rewritten hold tests fail only if the hold ends before the look they wait for; comments say why; every identifier resolves | — |
