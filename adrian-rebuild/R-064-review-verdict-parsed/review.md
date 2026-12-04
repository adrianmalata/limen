<!-- PL: Recenzja R-064 (Limen czyta werdykt recenzenta do pola `review` rekordu). Runda 1 (4.12): PASS, wszystkie
kryteria spełnione, osiem uwag bez blokujących; poprawione przez sesję główną tylko teksty (punkt otwarty 5 w outcome.md,
Rollback w ticket.md, przebieg `fails-before` sesji głównej), uwaga o linii zmiany kryteriów kontynuowanego recenzenta
przekazana do R-069, zdublowany wzorzec sha zostaje punktem otwartym. Stan: recenzja zamknięta. -->

# R-064 review

## Round 1 (2026-12-04, by day, `limen-rebuild-78`)

- Before: the implementer's `DONE` after its `BLOCKED` (Decisions 11, 12); `review-guard.mjs compare --git` → "within
  its limits"; the gate (product 2777/2777 in 714.2 s, tools 689/689, exit 0) and `fails-before.mjs` (179 tests at
  `677a881c`, 20 fail, every one new, exit 0) beside the review; `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` at effort `high`; `review-guard.mjs compare` → "unchanged". Verdict **PASS**: AC-1–AC-6
  met; eight notes, none blocking; T-29, T-30, T-14, T-01, T-38 and T-09 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: outcome open point 5 misstates it: on an unreadable result the job still ends `failed` (wrapper's catch, or the reaper) | done: `outcome.md` open point 5 corrected (D-053 (2): text only) |
| 2 | note · proven: `## Rollback` says records with `review` still read after a revert; the code before refuses `review` and `AC-tests` | done: `ticket.md` → Rollback names the removal of both from the reviewer records written since |
| 3 | note · observed: `## Fails before` lacks the main session's `fails-before.mjs` run | done: added to `outcome.md` |
| 4 | note · observed: a continued reviewer prints "criteria … changed: removed AC-tests" | to R-069's notes (D-092): R-069 decides a continued reviewer's candidate and criteria (Decision 12 (7)), and the line belongs with that; a continued reviewer gets no verdict today, loudly |
| 5 | note · observed: "1 note" where Decision 8 says `<n> notes` | no change: Deviation 4, the singular is right English |
| 6 | note · observed: `templates/manual.md:95` changed outside `## Change` | no change: it keeps the manual's sentence true (Deviation 1) |
| 7 | note · observed: the record validator repeats the sha pattern beside `verdict.ts` (T-25) | no change in this ticket: no ticket rewrites that part, so `outcome.md` → Open point 6 (D-092) |
| 8 | note · guessed: a bulleted or indented finding line is free text | no change: Decision 4's "starts with", as the rebuild's own parser; the model's adherence is step 6.3 |
