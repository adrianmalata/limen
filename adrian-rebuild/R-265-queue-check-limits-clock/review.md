<!-- PL: Recenzja R-265 (progi i settle kolejki startowej oraz limit Checka na zegarze z R-258). Runda 1 (18.12): PASS, każde
kryterium spełnione, cztery uwagi bez blokującej: dwa testy limitu jednej minuty nie odróżniają zegara od czasu
rzeczywistego, READ_WAITS obejmuje cały src/clock.ts, limen seat queue czyta czas przed dwusekundową próbką obciążenia,
a druga awaria zegara testu w kolejce zastępuje pierwszą. Uwagi 1–3 przechodzą do R-266 (jego Decyzja 2), uwaga 4 do
otwartych punktów outcome.md. Stan: zamknięta w rundzie 1. -->

# Review of R-265

## Round 1 (2026-12-18, `limen-rebuild-129`)

- Before: `rebuild-implementer` → `BLOCKED` before any change (a still test clock and the settle; Decision 2),
  resumed → `DONE` with five deviations; `compare --git` → "within its limits". The main session's gate → exit 1,
  4601/4602 (`test/cli/spawn.test.ts:1181`, equal queue stamps; Decision 3); `fails-before.mjs` → exit 0 (11 failed
  and 6 cancelled of 256 at `fadc3153`). A fresh `rebuild-implementer` (D-220 (4)) → `DONE`, a 1 s clock move in that
  test; `compare --git` → "within its limits"; the gate → exit 0, 4602/4602, tools 873/873. Then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → consistent.
  Verdict **PASS**: AC-1–AC-7 met; four notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the two rewritten `[timeout: 1m]` tests pass at `fadc3153` under the gate's 180 s timeout, so they do not pin that the clock's move fired the limit; `result.ms < MINUTE_MS` would | to R-266 (its Decision 2), the next ticket of tests on the clock, as R-258's notes went to R-264 |
| 2 | note · observed: `READ_WAITS` lists all of `src/clock.ts`, so a read command could reach `sleep`, `after` or `heldWithin` unseen | to R-266 (its Decision 2), which changes `test/structure.test.ts`'s scans |
| 3 | note · observed: `queueReport` reads `clock.now()` before the 2 s `readLoad()`, so `limen seat queue` shows the settle about 2 s longer and each wait about 2 s shorter than before | to R-266 (its Decision 2) |
| 4 | note · guessed: a test clock that fails while a job is queued fails again in `leaveQueue`'s `stampOn`, and the second error replaces the first (tests only) | `outcome.md` → Open points (D-092): not proven, and `systemClock` never throws |

Closed in round 1: PASS, and nothing is fixed in this ticket (D-053 (2)).
