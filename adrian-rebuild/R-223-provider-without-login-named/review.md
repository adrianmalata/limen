<!-- PL: Recenzja R-223 (job lub przebieg badawczy, którego trasa wskazuje dostawcę bez loginu, kończy się rodzajem
`launch` ze szczegółem z dostawcą trasy i linią Pi). Runda 1 (14.12, dzień): pierwsza odpowiedź recenzenta odrzucona
przez `review-verdict.mjs` za formę trzech uwag (bez części dowodu), powtórzona recenzja PASS, kryteria AC-1–AC-6
spełnione, cztery uwagi bez blokady: sprzeczne zdanie w `docs/seat/README.md` poprawione przez sesję główną (D-053
(2)), trzy bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-223

## Round 1 (2026-12-14, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". `fails-before.mjs` → exit 0: 3 of 99
  tests of the 4 changed files fail at HEAD, one of them the new module's file, which does not load. The gate → exit 0
  (4192/4192, tools 872/872). Then `review-guard.mjs snapshot` and `diff`.
- First reply: `rebuild-reviewer` (effort `high`, D-177), verdict PASS; `compare` → "unchanged"; `review-verdict.mjs`
  → exit 1, "rejected": three findings had no ` · <evidence>` part, so the reply was rejected and the review ran again
  (protocol step 5). Its one point not repeated below, that `outcome.md` → Failing before still expected the fake's
  own `no-login` test to fail at HEAD, the main session fixed in `outcome.md` (D-053 (2)).
- Second reply: a fresh `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1–AC-6 met (AC-1–AC-5 run by the reviewer); four notes, none blocking; T-29,
  T-30, T-10 and T-25 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/seat/README.md` → A run's end still says the end comes from Pi's output stream alone and a nonzero exit is `exit` | fixed by the main session (a docs fix in a PASS round, D-053 (2)): the bullet names the no-login end's first stderr line and its `launch` |
| 2 | note · observed: `runInternalJob` keeps its `split pending` suppressions (T-27 (1)) | no change: R-082 brings the debt suppressions to zero, as for R-203 and earlier tickets that changed the function (outcome Deviation 4) |
| 3 | note · observed: a route with no provider gets the provider Pi's line names | no change: a record before R-152 may hold no provider, and the bounded first line is the only other source; recorded as outcome Deviation 3 and tested |
| 4 | note · guessed: an earlier stderr line, such as a warning, makes the end fall back to `exit` | no change: the ticket reads the first line only (AC-6), the fallback is today's end, and seat step 9.3 reads the real order (Risk) |
