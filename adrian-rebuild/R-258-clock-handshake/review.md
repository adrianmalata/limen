<!-- PL: Recenzja R-258 (moduł zegara `src/clock.ts`, knob testowy `LIMEN_CLOCK`, zamrożony zegar w każdym projekcie
testowym i oczekiwanie na handshake wrappera na zegarze). Runda 1 (18.12): PASS, cztery uwagi bez znaleziska
blokującego; pierwsza odpowiedź odrzucona przez `review-verdict.mjs` za nazwę sekcji, którą źle podał prompt sesji, druga
przyjęta. Uwagi 1, 2 i 4 przechodzą do R-264, uwaga 3 zostaje otwartym punktem. Stan: zamknięta w rundzie 1. -->

# Review of R-258

## Round 1 (2026-12-18, `limen-rebuild-128`)

- Before: `rebuild-implementer` → `DONE` with five deviations and three open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4589/4589, tools 873/873. `fails-before.mjs` → exit 0 (6 of 259
  fail at `ce2fbe9a`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged". `review-verdict.mjs` rejected the first
  reply: its third section was `## Rule questions`, the name the main session's prompt gave in place of
  `## Taste questions`. The same reviewer, resumed, sent the reply again with that heading and the same substance (one
  rule label shortened, `T-03 / T-25` → `T-03`). The auto-mode check refused the main session's write of that reply to
  `node_modules/.rebuild-review/R-258.reply` three times, as an edit of a verdict after a rejection; Adrian allowed it
  (about 12:15: "tak"), and the reply was saved as the reviewer sent it; `compare` → "unchanged"; `review-verdict.mjs` →
  consistent.
  Verdict **PASS**: AC-1–AC-8 met; four notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a clock file that cannot be read makes `waitForHandshake` throw `BAD_DATA` before its `try`, so the launched wrapper gets no TERM or KILL (test mode only) | to R-264 → `## Decisions` 3: the handshake arms its timer inside its `try`, as R-264 is the ticket that makes the clock's failures reach the callers (note 2); a fix here would be a code round for a test-mode-only path (D-092) |
| 2 | note · observed: the file clock's failures raised in a watch callback, a microtask or the watcher's `error` listener surface as uncaught exceptions with no final line (T-02) | to R-264 → `## Decisions` 3: the wrapper's limits move onto the clock there, so its timers' failures must reach the wrapper's own failure path, not the process's uncaught handler |
| 3 | note · observed: no end-to-end test advances a test project's clock under a waiting `bin/limen` spawn | unchanged: no test can see when the CLI arms its timer, so an advance could come first and leave the spawn waiting to the test's timeout; the manual-clock unit test and the file-clock tests prove the two halves (`outcome.md` → Open point 2) |
| 4 | note · observed: `test/manual-clock.ts`'s sleep repeats `src/clock.ts`'s | to R-264 → `## Decisions` 3: once R-258 is HEAD, `fails-before.mjs` copies tests over a tree that has the module, so the manual clock can build its sleep from it |
