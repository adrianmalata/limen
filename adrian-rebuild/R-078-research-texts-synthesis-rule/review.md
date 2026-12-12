<!-- PL: Recenzja R-078 (plik reguły syntezy w zadaniu sędziego i nowe teksty badań). Runda 1 (12.12, dzień): PASS,
kryteria AC-1–AC-8 spełnione, trzy uwagi bez blokady: dwie bez zmian z powodem, jedna (luka sprawdzenia T-10 dla
„7 to 40 … digits”) przeniesiona do otwartych punktów `outcome.md`. Stan: zamknięta w rundzie 1. -->

# Review of R-078

## Round 1 (2026-12-12, by day)

- Before: `rebuild-implementer` → `BLOCKED` on a test name with two identifiers (settled as Decision 7, with Decision
  8 for `docs/jobs.md`), then, resumed, `DONE`. `compare --git` → void, only because Change 8 named its four deletions
  in one span with spaces; accepted by D-264 (Change 8 rewritten, a new `snapshot --git`), then "within its limits".
  The gate → exit 0 (`npm run check` 4161/4161, tools 869/869); `fails-before.mjs` → exit 0: the 3 changed test files
  fail at HEAD. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-8 met (AC-1 112/112 run by the reviewer; AC-8 by a byte comparison of the four texts with
  the ticket's fences); three notes, none blocking; T-14, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `fails-before` shows the three files failing at their imports of the new exports, not at their assertions; by inspection each assertion fails at HEAD on its own mechanism too | no change: the files cannot load without the exports, which are the change; the reviewer's reading confirms each test checks its mechanism |
| 2 | note · observed: "7 to 40 lower-case hexadecimal digits" in `templates/modules/research/manual.md` is a bound with no registry limit and no judgment mark, which T-10's scan misses since "digits" is no unit it reads | no change in this ticket: the text is the sheet's, word for word, and code enforces the bound (`REPOSITORY_AT`, `src/research/sources.ts`); the gap of T-10's Check goes to `outcome.md` → Open points (D-092) |
| 3 | note · observed: `synthesisRule()` reads the package file at each judge's launch and throws if it is missing, before `jobFolder` | no change: a missing package text is a broken install that throws (T-01), as a missing preamble does, and the runner's next pass reaps the run |
