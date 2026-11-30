<!-- PL: Recenzja zmiany narzędzia same-task.mjs według D-157 (koniec próby przy pierwszym landzie). Runda 1: PASS
z sześcioma uwagami; dwie poprawione przez sesję główną w outcome.md i plan.md (przebieg „fails before” sesji
głównej, wpis D-158 dla Q-120), cztery odrzucone z uzasadnieniem, dwie z nich jako otwarte punkty outcome.md.
Stan: zamknięta, bez dalszej rundy (D-053 (2)). -->

# Review: the same-task runner ends an attempt at the first land

## Round 1

Inputs: `ticket.md`, the diff `node_modules/.rebuild-review/same-task-first-land.diff` (written by `review-guard.mjs
diff` after the accepted run, D-158), `taste.md`. `review-guard.mjs compare` after the review → exit 0 (unchanged);
`review-verdict.mjs` → exit 0 (consistent).

Verdict: **PASS**. AC-1–AC-4: met (the reviewer ran the tool's tests, 77/77, and `HEAD`'s runner in memory with the
new test and fake files, 65 pass and 12 fail, the twelve of `outcome.md`).

| # | Finding | Kind | Decision |
|---|---|---|---|
| 1 | The jobs are read at every owner-turn check, where item 1 says only once `main` has moved | note · observed | Rejected: the read existed before for the running-job rule, and the land search adds none (outcome, Deviation 4); item 1 aims at no extra read. |
| 2 | The fake's new `commit` step is not the land step `## Change` names | note · observed | Rejected: AC-4 (c) needs a coordinator commit on `main` with no job, which no existing step makes (outcome, Deviation 1). |
| 3 | `summarize` searches for the landed worker again after the stops; a following job `done` with no commit of its own could name the candidate | note · guessed | Rejected, kept as an open point in `outcome.md`: the end comes at the coordinator's next quiet moment, a following job is then running and its stop leaves it not `done`; its tip would hold the landed code anyway. |
| 4 | `ancestor()` reads a `merge-base` status other than 0 or 1 as "not landed", silently | note · observed | Rejected, kept as an open point in `outcome.md`: the `landed` field read it the same way before; the tips are commits of the same clone. |
| 5 | `## Fails before` records the implementer's run, where AC-2 names the main session's | note · observed | Fixed by the main session: its own run (65 pass, 12 fail, the same twelve) is recorded in `outcome.md`. |
| 6 | Q-120 is cited in `ticket.md` but not recorded in `plan.md` | note · proven | Fixed by the main session: D-158 in `plan.md` → `## Decisions`, and `## State`. |

The round's fixes touch only `outcome.md` and `plan.md`, so it closes with no further round (D-053 (2)).
