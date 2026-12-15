<!-- PL: Recenzja R-226 (pozostałe narzędzia seata rzucają błąd Limena, `SeatFailure` znika). Runda 1 (16.12, noc
D-273): PASS, AC-1–AC-7 spełnione, pięć uwag bez blokujących; do poprawki w rundzie 2 idą uwagi 2 (test wdrożenia),
3 (komentarz ponad 120 kolumn), 5 (test renderera we własnym pliku) i część uwagi 4 (jedna funkcja umieszczania
jednostek seata), a także znalezisko sesji głównej o dwóch kopiach wyboru najgorszej porażki; uwaga 1 bez zmian, z
powodem. Runda 2 (16.12): PASS, AC-1–AC-7 spełnione, bez znalezisk. Stan: zamknięta w rundzie 2. -->

# Review of R-226

## Round 1 (2026-12-16, night run of D-273)

- Before: `rebuild-implementer` → `DONE` with nine deviations from the ticket and four open points (`outcome.md`);
  `compare --git` → "within its limits". The main session's gate → exit 0 (4310/4310, tools 872/872); its
  `fails-before.mjs` run → exit 0 (369 tests, 107 fail at HEAD, each new test among them), recorded in `outcome.md` →
  `## Fails before`. Then `review-guard.mjs snapshot` and `diff` (the untracked `outcome.md` in the diff).
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; five notes, none blocking; T-29 and T-30 answered (each new test fails at HEAD for
  one reason; the new comments say why, and every identifier resolves).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `scanFailure` takes its class from the worst thrown value through `failureOf(stepFailure(…))`, so a typed refusal in the scan exits 5 as `REFUSED_AFTER_VALIDATE` and a non-plain error 5 as `INTERNAL`, where every scan failure exited 4; only the `BAD_DATA` and `STEP_FAILED` paths are tested | unchanged: the class of each value is `stepFailure`'s, T-38's rule for every step after validate, which `test/operation.test.ts` tests and the seat sweep's `runFailure` applies; class 5 for an unexpected exception is T-02's; the scan's own part, the worst value's class and code, is what the `BAD_DATA` and `STEP_FAILED` tests read; `outcome.md` → Deviation 2 records the change. The choice of the worst value moves to one function (Decision 2 (5)) |
| 2 | note · observed: deploy's `returned` now maps a Limen error of class internal to `INTERNAL` (exit 5), where it kept its code with class environment (exit 4); neither that branch nor the wrap has a test | fixed in round 2 (Decision 2 (2)): a changed behaviour gets a test that fails before it (T-28 (4), V-9) |
| 3 | note · proven: a changed doc comment runs past the 120 columns T-27 keeps (`seat/research-account.ts:305`, about 140) | fixed in round 2 (Decision 2 (1)); the main session found no other added comment line over the limit (`grep` of the added lines; the other long added lines are strings, test names and Markdown paragraphs, as before) |
| 4 | note · observed: one error policy is written several times: the same rewrap of `placeUnitFiles`' failure in three files, and `unreadRecord` and `withEngineStep` repeat a reader's error rewrapped with a step | the rewrap of `placeUnitFiles`' failure: fixed in round 2 (Decision 2 (4)); it stands five times with its verifier (`seat/github-setup.ts` from R-225, `egress.ts` in its own words), a policy T-25 (1) gives one module. `unreadRecord` and `withEngineStep`: unchanged, as each is the one place of its own policy (the owner channel's records, whose code depends on the error; files npm wrote, whose message the caller may replace); one function for both would take a mode for each |
| 5 | note · observed: the `INTERNAL` test sits in `test/seat/egress.test.ts`, while what it checks is mostly `failureOutcome`'s stack printing in `seat/tool-outcome.ts` | fixed in round 2 (Decision 2 (3)): T-29 (1) and (3), the renderer's test in its module's mirror and the invariant's in egress's |

The main session's own finding of round 1, fixed in round 2 (Decision 2 (5)): `scanFailure` (`seat/research-account.ts`)
copies the choice of the worst failure by class from `runFailure` (`src/runtime/sweeping.ts:288-296`); T-25 (2) moves a
pure function to the module that owns its concept once a second module needs it, here `src/outcome.ts`, beside
`failureOf` and `EXIT_CODES`.

## Round 2 (2026-12-16, night run of D-273)

- Before: `ticket.md` → Decision 2 and a new `snapshot --git`; a fresh `rebuild-implementer` → `DONE` with Deviations
  10–13 (`outcome.md` → `## Round 2`: `placeSystemUnits` in `seat/units.ts`, `worstFailure` in `src/outcome.ts`, the
  renderer's tests in `test/seat/tool-outcome.test.ts`, deploy's `INTERNAL` test with no new seam, five more comment
  lines of round 1 at 121 columns wrapped); it also ran `fails-before.mjs` into
  `node_modules/.rebuild-review/R-226-round2-implementer.fails`, an ignored file. `compare --git` → "within its limits".
  The main session's gate → exit 0 (4316/4316, tools 872/872); its `fails-before.mjs` run → exit 0 (489 tests, 113 fail
  at HEAD, each new test of round 2 among them), in `outcome.md` → `## Fails before`. Then `snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; each item of Decision 2 done as worded, no behaviour of round 1 changed beyond Decision 2
  (4)'s message words (egress's and the GitHub setup's, Deviation 11); no finding. T-25, T-29 and T-30 answered.
