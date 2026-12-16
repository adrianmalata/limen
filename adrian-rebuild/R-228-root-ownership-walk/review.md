<!-- PL: Recenzja R-228 (jedno przejście własności roota dla lekarza, pollera i instalatora GitHuba). Runda 1
(16.12, dzień, `limen-rebuild-123`): PASS, AC-1–AC-6 spełnione, siedem uwag bez blokujących; dwie opisane w
`outcome.md`, trzy przeniesione do notatek R-238 i R-248, dwie bez zmian z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-228

## Round 1 (2026-12-16, by day, `limen-rebuild-123`)

- Before: `rebuild-implementer` → `DONE` with six deviations and two open points; `compare --git` → "within its
  limits". The main session's gate → exit 0 (`npm run check` 4391/4391, tools 872/872); `fails-before.mjs` → exit 0
  (13 of 265 fail at `32e1d0a1`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; seven notes, none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the two release-line tests fail at `32e1d0a1` for the old fixed uid 0, not for the rule each names; in the new code each pair isolates its rule | fixed by the main session: `outcome.md` → `## Fails before` says so |
| 2 | note · observed: the setup's `ROOT_FILE_UNSAFE` test fails at `32e1d0a1` because it mocks `fs.statSync`, which only the new walk calls | fixed by the main session: `outcome.md` → `## Fails before` says so |
| 3 | note · proven: the test name "…asks to repair one to a file others may write" is inaccurate (the FIX comes from the folder at 0777) | to `## Tickets` → the note of R-248 (D-092), which takes the named tests' names |
| 4 | note · observed: `canRead` runs `test -r`, a system tool `src/platform/requirements.ts` does not declare (T-12) | to `## Tickets` → the note of R-238 (D-092): the doctor's `getfacl` and `stat` are undeclared already, so one change declares the three or runs them through the runner; `test -r` is the check the doctor's own repair text names |
| 5 | note · observed: `whenPresent` is a fourth per-file absence helper beside `present`, `unlessMissing` and `whenAbsent` (T-25 (1)) | to the same note of R-238, which folds them into one |
| 6 | note · observed: `src/integrations/github-review.ts` changed outside the ticket's files (Deviation 2), and `githubOrigin` has no test of its own | unchanged: `outcome.md` → Deviation 2 gives the reason (no `catch {}` for "no origin"); `GITHUB_ORIGIN`'s `CODE:` test is R-239's |
| 7 | note · guessed: a doctor read that fails with `EACCES` now ends the run where it printed FIX | unchanged: Change 4 asks it (T-01); `outcome.md` → Open point 1, `unmeasured`, shown by 9.2's doctor run |
