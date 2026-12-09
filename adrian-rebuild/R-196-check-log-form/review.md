<!-- PL: Recenzja R-196 (numery nieudanych przebiegów w rekordzie checks i polecenia `gh api` w nagłówku wake'a
`check`). Runda 1 (9.12): PASS, AC-1–AC-6 spełnione, pięć uwag bez blokujących; wszystkie przyjęte z powodem, uwaga 5
(długość nagłówka przy 100 przebiegach) trafia do punktów otwartych `outcome.md`. Stan: recenzja zamknięta w rundzie
1. -->

# Review of R-196

## Round 1 (2026-12-09, `limen-rebuild-100`)

- Before: `rebuild-implementer` (by its name) → `DONE`; `compare --git` → "within its limits"; the gate → exit 0
  (3657/3657, tools 800/800); `fails-before.mjs` → exit 0 (5 of 101 fail at HEAD); `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met; five notes, none blocking; T-29,
  T-30 and T-10 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `listed` gets a guard the ticket does not name (an answer listing more than `PAGE` runs fails the read), with its own test | accepted: `outcome.md` → Deviation 1; T-10, a limit enforced where the record is made, so no record its own reader refuses is written; Change 1's file, no new call |
| 2 | note · observed: `test/cli/sweep.test.ts`, outside Change 5's list, gets a run `id`; the R-122 test filters on GitHub's run URL | accepted: `outcome.md` → Deviation 2; the fixture follows GitHub's answer, which always holds an id, and the reviewer checked that the new filter still catches the fixture's `html_url` |
| 3 | note · observed: the nine refusal cases of the record-validation test pass at HEAD for another reason (the old validator refuses the key) | accepted: the 100-id case fails at HEAD, so the test fails before the change as a whole; each refusal case checks the new reader after it |
| 4 | note · observed: `failed` counts every listed failing run while `runs` is de-duplicated | accepted: the count is as it was before this change, and one page of GitHub's listing does not name a run twice; making them agree is a code change for a case not seen |
| 5 | note · guessed: nothing bounds the header's length; 100 failed runs give about 13 KB | accepted: no ticket rewrites the header, so it goes to `outcome.md` → Open points; a project's workflows give a few runs per commit, and R-085's context-message budgets are where a bound on a wake's header belongs |
