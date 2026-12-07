<!-- PL: Recenzja R-070 (Limen sam zapisuje werdykt recenzji na `main`). Runda 1 (7.12): PASS, kryteria AC-1–AC-16
spełnione, cztery uwagi nieblokujące: checkout zostaje w tyle po CHECKOUT_BEHIND mimo `filed` (dopisane do punktów
otwartych outcome.md przez sesję główną), reguła pokrycia nie odróżnia dodania pliku recenzji od zmiany (punkt
otwarty), praca stanu poza zakresem (inwentarz R-072 idzie osobnym commitem) i testy padające przy HEAD na nieznanym
polu. Stan: recenzja zamknięta w rundzie 1. -->

# Review of R-070

## Round 1 (2026-12-07, by day, `limen-rebuild-89`)

- Before: `rebuild-implementer` made the change; one `BLOCKED` (the `caller` wording over T-10's 100 characters),
  settled by the main session under D-183 (`ticket.md` → Decisions, the second entry), a new `snapshot --git` (D-035)
  and the same agent resumed; `DONE`; `review-guard.mjs compare --git` → "within its limits" (before and after the
  resume); the main session's `fails-before.mjs` → exit 0 (the six files fail at `HEAD`, 8 of 160 tests); its gate →
  exit 0 (3222/3222, tools 800/800); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-16 met; four notes, none blocking;
  T-29, T-30, T-41, T-40, T-14 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: after a CHECKOUT_BEHIND try the next try records `filed` from the file on `main`, while the checkout stays behind and the read-tree step is only in the job's log | fixed by the main session in `outcome.md` → Open points 2 (D-053 (2)): it now says that the checkout stays behind until someone runs the step the log names; no code change, since bringing a checkout that git refused is the step's own (CHECKOUT_BEHIND, R-037) |
| 2 | note · observed: the coverage entry checks paths only, so a commit with the trailer `file-review FNNN` that rewrites or deletes a filed review is covered as one that adds it | no change here: a trailer is a mistake guard, not a boundary (A-006 coverage (2), the other ticket commands are path rules too); the owner channel's rule has no kind of change per path; `outcome.md` → Open points (D-092: no ticket rewrites that part) |
| 3 | note · observed: the diff holds state work outside R-070's Change: the untracked `evidence/inventories/R-072.md` and the edits of `plan.md` and `state-log.md` | in part: `R-072.md` goes in the separate `State:` commit of R-072's scope; `plan.md` and `state-log.md` (the handover's `log-previous`, R-070's status, `## State`) go in R-070's commit, as protocol step 7 says |
| 4 | note · observed: the wake-text and sweep tests fail at `HEAD` because the older record refuses the unknown field `filing`, not on the mechanism | no change: unavoidable for a new record field (D-079); `test/job/wake-delivery.test.ts` checks the mechanism on a record passed directly, and the implementer's run with `test/plant.ts` is in `outcome.md` → Fails before |
