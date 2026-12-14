<!-- PL: Recenzja R-224 (`limen show` wylądowanego joba pokazuje zmianę z rekordu zamiast błędu gita po usunięciu
gałęzi). Runda 1 (14.12, dzień): PASS, kryteria AC-1–AC-4 spełnione, pięć uwag bez blokady: jedna (188-znakowa
linia komentarza w teście) do notatek R-084 według D-092, cztery bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-224

## Round 1 (2026-12-14, by day)

- Before: `rebuild-implementer` → `DONE`; `compare --git` → "within its limits". `fails-before.mjs` → exit 0: 3 of 33
  tests of the changed file fail at HEAD. The gate → exit 0 (4196/4196, tools 872/872). Then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-4 met (AC-1–AC-3 run by the reviewer); five notes, none blocking; T-29, T-30, T-01 and T-04
  answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `src/project/git.ts` gets `commitDiffstat`, outside `## Change`'s files | no change: git runs only through that module (T-25), recorded as outcome Deviation 1 |
| 2 | note · observed: test (d) beyond (a)–(c) | no change: it tests Change 1's clause that a failed diff gives the one line, and failed before the change |
| 3 | note · proven: the header comment line of `test/cli/show.test.ts` is 188 characters, past the 120 columns | to R-084's notes (D-092): R-084 makes comments resolve and rewraps them, and a test fix here would need a further round for one comment line |
| 4 | note · observed: an unreadable workspace repository still ends `GIT_FAILED` with git's stderr | no change: an exit-4 environment failure of the whole command (T-02), as before the change for every job; outcome Open point 3 |
| 5 | note · observed: a land that moved nothing (`from` = `sha`) shows no `diff:` block | no change: an empty diff of a land that changed nothing is true, and no git error shows; outcome Open point 1 |
