<!-- PL: Recenzja R-251 (runtime, moduły jobów, hooki i reszta src/ nazywają swoje błędy). Runda 1 (17.12, sesja
dzienna limen-rebuild-126): PASS, sześć uwag bez znaleziska blokującego; dwie (`branchTip` gubi błąd odczytu gałęzi,
cztery funkcje z listy wyjątków łapią każdy błąd) idą do notatki R-082, dwie do punktów otwartych `outcome.md`, dwie bez
zmian. Stan: zamknięta w rundzie 1. -->

# Review of R-251

## Round 1 (2026-12-17, `limen-rebuild-126`)

- Before: `rebuild-implementer` → `DONE` with six deviations and three open points; its runs of the new tests at the old
  code were refused by the session's auto-mode check, and it did not work around them; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4563/4563, tools 872/872. `fails-before.mjs` → exit 0 (9 of 403
  fail at `3d1d5c5a`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met; six notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: R-234's note 1 (the steering timer's walk growing the kept list without bound) has no test that fails before the change; the growth stayed in memory | to `outcome.md` → Open point 5 (D-092): the fix stands, and a test of memory growth would read the hook's private state |
| 2 | note · observed: `recordSideFailure` appends the log first, so a transition that fails after it makes a retry write the log line twice, while the record holds the failure once | unchanged: the record is what counts a failure (R-234 note), and a repeated log line loses nothing |
| 3 | note · observed: `branchTip` (`src/project/git.ts`) reads any non-zero exit of `rev-parse` as no branch, so a failed read drops the branch from the damaged record's step with no word | to a new R-082 note in `## Tickets` (D-092): `branchTip` is R-238's file, and the fix touches every caller |
| 4 | note · guessed: `entryText` (`src/job/steer-inbox.ts`) calls `stat`, then `readFile`, so a removal between them fails `limen stats --signals`; a race only | to `outcome.md` → Open point 6 (D-092) |
| 5 | note · observed: `startRound`, `takenState`, `readOnlyEffect` and `fileOwners` stand in `HANDLER_EXCEPTIONS` with their code unchanged and give any error back as a value, defects included | to the same R-082 note: R-082 settles the exception lists (D-269 (3)) |
| 6 | note · observed: Deviation 1's run validator refuses no run Limen wrote: `a95d64da`'s start writes every required field, and routes have had the `TeamRoute` form since `fce1400f` | unchanged: it confirms Deviation 1 and `outcome.md` → Open point 2 |
