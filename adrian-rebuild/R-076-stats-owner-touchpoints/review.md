<!-- PL: Recenzja R-076 (`limen stats`: pytania do właściciela według rodzaju, przyczyny i stanu, części czasu
realizacji `checks` i `owner wait`, linia przebiegów kryteriów, cztery notatki). Runda 1 (noc 7/8.12): PASS, AC-1–AC-7
spełnione, siedem uwag bez blokujących; przyjęte albo w otwartych punktach dla R-138, który dalej zmienia `limen
stats`. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-076

## Round 1 (2026-12-08, the night run)

- Before: `rebuild-implementer` made the change (`DONE`, eight deviations, four open points); `compare --git` →
  "within its limits"; the main session's gate → exit 0 (3450/3450, tools 800/800); `fails-before.mjs` → exit 0 (43
  tests, 23 fail at HEAD, each for the expected reason); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7 met; seven notes, none blocking; T-10,
  T-18, T-25, T-29, T-30 and T-40 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: two unit tests fail at HEAD only on their companion field (`checks` or `owner` 0), not on the mechanism they name | accepted: each still catches the regression of its mechanism (an unended run or question counted as 0), as the reviewer says |
| 2 | note · observed: the `Not read` test checks unknown checks and unknown owner wait together (T-29 (3)) | accepted: one line of `Not read` that names both; `outcome.md` → Open points |
| 3 | note · observed: an unanswered question of an abandoned job counts as `open` and leaves a later land's owner wait unknown for good, while `isOpen` reads it as closed | to `outcome.md` → Open points, for R-138, which changes `limen stats` next (D-092): D-242 (5) names three standings, and a fourth, "abandoned", is that ticket's to add |
| 4 | note · observed: a coordinator's question asked after its ticket's last land goes to that land, so its time enters a lead time that had ended | to `outcome.md` → Open points, for R-138 |
| 5 | note · observed: a criteria run `not run` (never started) makes the land's `checks` unknown, though it took no check time | accepted: z. 10's rule, named on `Not read` and in `docs/jobs.md` |
| 6 | note · observed: a damaged question file now ends `limen stats` with BAD_DATA, while a damaged record is only counted on `Not read` | to `outcome.md` → Open points, for R-138: the one reader of questions throws, as R-178 made it for the round count |
| 7 | note · observed: `limen stats`' help line names neither the questions nor the criteria runs | accepted: the help line stays within 100 characters (T-10) and `docs/commands.md` lists the sections; `outcome.md` → Open points |
