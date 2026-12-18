<!-- PL: Recenzja R-259 (słowo plant znika z `test/`: moduł `test/test-project.ts`, `testProject()`, `TestProject`;
narzędzie pomiaru kontekstu ładuje nowy moduł, a dla starszych refów stary). Runda 1 (18.12, przebieg 2 nocy D-279):
FAIL na jednym znalezisku blokującym, 135 linii komentarzy ponad 120 kolumn po zmianie nazw; cztery uwagi, wszystkie
poprawione przez świeżego implementera (Decyzja 3 ticketu). Runda 2: PASS, pięć uwag bez znaleziska blokującego,
żadna nie wymaga zmiany. Stan: zamknięta w rundzie 2. -->

# Review of R-259

## Round 1 (2026-12-18, run 2 of the night of D-279's restart)

- Before: `rebuild-implementer` → `DONE` with four deviations and four open points; `compare --git` → "within its
  limits". The main session's gate → exit 0, tests 4600/4600, tools 873/873. `fails-before.mjs` → exit 0, 2 of 3733
  fail at `414f253d`: the T-31 kept-waits scan (the copy holds the old module beside the new one) and A-066 by the
  copy's path length (R-202's open point 4); for a rename of tests the implementer's in-tree runs are the proof
  (D-276 (4)). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **FAIL**: AC-1–AC-7 met; one blocking finding, four notes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | blocking · proven: the rename puts 135 comment lines of `test/` and the tools past 120 columns (122 new), against "Lines are at most 120 columns" (`CONTRIBUTING.md:45`, the styleguide), which T-27 keeps; Biome does not reflow comments | fix: `ticket.md` → Decision 3 (a), a fresh implementer rewraps them |
| 2 | note · observed: the `a0.8.0` run of `test-context-size.mjs` compares that ref's rows with `ROWS`, the working tree's roles, so a later role change would fail it for a second reason (T-29) | fix: Decision 3 (b), the run compares with the roles of `a0.8.0`'s own templates |
| 3 | note · observed: `role-context.mjs:56-57` says `test/plant.ts` belongs to the refs "from R-127 to R-258", but R-258 lands after R-259 | fix: Decision 3 (c), "the refs from R-127 to before R-259" |
| 4 | note · observed: `outcome.md` cites `test/cli/spawn.test.ts:2471`, `:2543`, `:2551`; the tree's lines are `:2475`, `:2547`, `:2555` | fix: Decision 3 (e), every line `outcome.md` cites is checked again after the rewrap |
| 5 | note · observed: some comments were rewrapped and others not, so `outcome.md` → Open point 1's reason (a reflow would not be names only) does not hold | fix: with finding 1; Open point 1 goes |

The main session adds `adrian-rebuild/tools/gate-env.mjs:44`'s "Test plants" (the implementer's Open point 2) to the
round as Decision 3 (d): the comment names the fixture R-259 renames, and only `## Change` lets the implementer touch
a file of `tools/`.

## Round 2 (2026-12-18, the same night run)

- Before: a fresh `rebuild-implementer` (D-220 (4)) with `ticket.md`, `review.md`, `outcome.md` and the round-1 diff
  → `DONE`: 138 comment lines rewrapped in 46 test files and `gate.mjs`, the over-long-line count of Decision 3 (a)
  146 → 8 (eight test titles, seven of them over 120 already at `414f253d`), (b)–(e) done, deviations 5–8;
  `compare --git` → "within its limits". The main session's gate → exit 0, tests 4600/4600, tools 873/873. Round 1's
  `fails-before.mjs` run stands: round 2 changed comments and the tool's test only, no mechanism.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-7 met; five notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the new `a0.8.0` test title (`test-context-size.mjs:171`) is new code over 120 columns and could have been shortened | unchanged: Decision 3 (a) covers comment lines; the same file has three titles over 120 (`:132`, `:161`, `:195`) and the tree some 2700 title lines near or over the limit, which Biome keeps on their line; a width rule for titles would be a scan of its own, not this rename's |
| 2 | note · observed: the rewrap moves only line breaks and comment markers; code lines changed without a rename word are Biome's parameter wraps | unchanged: a confirmation of Decision 3 (a) |
| 3 | note · observed: the `a0.8.0` run compares with `rowsAt("a0.8.0")`, the ref's own templates through `rolesOf`, not `ROWS` | unchanged: a confirmation of Decision 3 (b) |
| 4 | note · observed: (c) and (d) are done; deviation 8 keeps the tool's behaviour | unchanged: a confirmation |
| 5 | note · observed: every `file:line` of `outcome.md` matches the tree | unchanged: a confirmation of Decision 3 (e) |
