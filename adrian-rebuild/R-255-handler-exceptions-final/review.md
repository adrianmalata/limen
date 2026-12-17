<!-- PL: Recenzja R-255 (ostateczna lista wyjątków handlerów z liczbami, `branchTip` odróżnia brak gałęzi od
nieudanego odczytu, zawężone catch-alle `fileOwners` i `takenState`). Runda 1 (17.12, restart nocy D-279): PASS, pięć
uwag bez znaleziska blokującego; uwaga 2 poprawiona w `outcome.md`, pozostałe bez zmian z powodem. Stan: zamknięta w
rundzie 1. -->

# Review of R-255

## Round 1 (2026-12-17, the night run of D-279's restart)

- Before: `rebuild-implementer` → `DONE` with five deviations and five open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4599/4599, tools 872/872. `fails-before.mjs` → exit 0 (4 of 202
  fail at `4262a308`: the tests of `branchTip`, `branchLandSync`, `fileOwners` and `recordStartState`; the count
  fixture of `test/structure.test.ts` fails only in the implementer's in-tree run, D-276 (4)). Then `review-guard.mjs
  snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-4 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `branchLandSync` still throws GIT_FAILED when a record's repository folder is gone, as at HEAD, since the git runner throws before `rev-parse` | unchanged: `outcome.md` → Open point 2 keeps it; no ticket of the plan rewrites the git runner's missing-folder throw (D-092) |
| 2 | note · observed: the callers table puts `hold-step.ts:60, 62, 77, 177` in one row with no function, though the calls are in `holdStep` and `keepOnBranch` | fixed by the main session in `outcome.md` → Callers of `branchTip` (protocol step 6: a PASS round whose fix touches only `outcome.md`) |
| 3 | note · observed: the new `.git` checks of `qualityWindow` and `planReplay` keep a workspace project's old result and add no handler | unchanged: a confirmation |
| 4 | note · observed: deviation 2 (`takenState` keeps every Limen error of class `environment`) is needed and matches Decision 1 | unchanged: a confirmation |
| 5 | note · observed: deviation 1 (`branchTipOrFailure`) is within Change 2, and its test fails at HEAD | unchanged: a confirmation |
