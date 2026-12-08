<!-- PL: Recenzja R-182 (zadanie joba budowane przez kod z ticketu: Ticket, Outcome, Scope, Out of scope z kopii
publikowanej, Criteria z rekordu ze zdaniem A-044, Seam i Lead; sekcja "Tasks" podręcznika usunięta). Runda 1 (noc
7/8.12): PASS, AC-1–AC-9 spełnione, cztery uwagi; kolejność zadania recenzenta w `docs/jobs.md` poprawiona przez sesję
główną (D-053 (2)), reszta przyjęta albo w otwartych punktach. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-182

## Round 1 (2026-12-08, the night run)

- Before: `rebuild-implementer` made the change (`DONE`, seven deviations, four open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3472/3472, tools 800/800); `fails-before.mjs` → exit 0 (15
  tests, 5 fail at HEAD, the spawn file at load); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-9 met; four notes, none blocking; T-14,
  T-18, T-29 and T-30 answered (T-14: the manual's "Name the file or folder to start at with `--seam <path>`" reads as
  required on every spawn, while `--seam` is optional).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/jobs.md` puts a reviewer's seam and lead after its review block, while the code and `docs/commands.md` put them before it | fixed by the main session, a `docs/` fix of a `PASS` round (D-053 (2)): the seam and lead sentence first, then the reviewer's block "after its seam and lead"; `node --test test/references.test.ts test/structure.test.ts test/help.test.ts` → exit 0 (103/103) |
| 2 | note · proven: `fails-before.mjs` does not show the five new spawn tests failing one by one, since the file fails at load at HEAD | accepted: `outcome.md` → `## Fails before` says so and points at the implementer's run on R-181's code |
| 3 | note · observed: for a worker of a `planned/` ticket, `--seam` is checked at the base before the start commit, so a seam inside the ticket's own folder passes under `planned/` and is refused under `active/` | to `outcome.md` → Open points, for R-183, which changes the spawn's task next (D-092): a seam is a place of code, rarely the ticket's folder |
| 4 | note · observed: `templates/worker.md:14` still says "Match the shape of the task", and no task names a shape now | to `outcome.md` → Open points 1 (already there): a role text outside this ticket's Change |
