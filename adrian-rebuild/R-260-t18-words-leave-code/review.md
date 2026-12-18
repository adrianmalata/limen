<!-- PL: Recenzja R-260 (słowa T-18 znikają z identyfikatorów i tekstów kodu; dane starszego Limena czytane w obu
formach albo przepisywane przez `limen migrate`). Runda 1 (18.12, przebieg 2 nocy D-279): PASS, siedem uwag bez
znaleziska blokującego; uwaga 1 (zliczenie w `outcome.md`) poprawiona przez sesję główną, uwagi 3–5 dopisane do
otwartych punktów `outcome.md`, reszta bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-260

## Round 1 (2026-12-18, run 2 of the night of D-279's restart)

- Before: `rebuild-implementer` → `DONE` with eight deviations and four open points (109 files, the four `git mv`
  moves of Change 1 in the index); `compare --git` → "within its limits". The main session's gate → exit 0, tests
  4614/4614, tools 873/873. `fails-before.mjs` → exit 0, 38 of 166 fail at `49b45e95`, mostly whole files that import
  the new names; Change 2's behaviour is proven by the implementer's in-tree runs. Then `review-guard.mjs snapshot`
  and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-5 met; seven notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `outcome.md` → Fails before miscounts the 38 failures (31 whole files, two Picture model tests and `test/job/view.test.ts`, not 30 and three) | fixed by the main session in `outcome.md` (protocol step 6: a PASS round whose fix touches only `outcome.md`) |
| 2 | note · observed: the older-marker test passes at HEAD's behaviour (it failed only on its missing import), so it guards `carriesMarker` against a regression | unchanged: at `49b45e95` the older marker is the one Limen writes, so no test of reading it can fail there; it checks one mechanism |
| 3 | note · observed: `node.older-kind` always names `limen migrate`, which rewrites only `.limen/picture`, so a map read through `picture build --dir <other>` is not reached | unchanged in code: `outcome.md` → Open point 5 (D-092); no ticket of the plan rewrites Picture's reader next |
| 4 | note · guessed: with Picture off, `limen migrate` still reads `.limen/picture`, so an unreadable map folder would stop the whole migration | unchanged in code: guessed, kept in `outcome.md` → Open point 6 (D-092) |
| 5 | note · observed: `CONTRIBUTING.md:23` still calls the GitHub module "the GitHub doorbell" | unchanged here: docs are R-081's (Out of scope); added to `outcome.md` → Open point 1 |
| 6 | note · observed: renaming `SPAWN_LEAD_ROLE` to `SPAWN_COORDINATOR_ROLE` changes R-077's recorded choice to keep the name | unchanged: D-146 (2) and T-18 name the "lead" refusal messages among the words to rename, after R-077's choice; no file and no reader outside the tests holds the old code |
| 7 | note · observed: `OLDER_COORDINATOR_ROLE` ("lead") is a role word a spawn refuses, not data an older Limen wrote; it is named and tested like the others | unchanged: a confirmation that AC-5 holds |
