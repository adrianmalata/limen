<!-- PL: Recenzja R-170 (hak na `main` przepuszcza odłączony worktree recenzji i odłączony HEAD). Runda 1 (6/7.12,
wieczór, `limen-rebuild-85`): PASS, wszystkie siedem kryteriów spełnione, cztery uwagi bez blokujących: szum
logującego haka w teście faktów, `outcome.md` do zmienionego AC-4 (poprawione), fikstura bajt w bajt jak hak a0.6.0,
zachowanie gita 2.53 na seacie zgadnięte (kroki 6.7, 6.8). Stan: recenzja zamknięta. -->

# R-170 review

## Round 1 (2026-12-06, `limen-rebuild-85`)

Reviewer: `rebuild-reviewer`, on `node_modules/.rebuild-review/R-170.diff` (the uncommitted change at HEAD
`e7c4dec9`), after the main session's gate (exit 0, 3135/3135, tools 773/773) and AC-4's `fails-before.mjs` run (exit
0, 4 of 112 fail at HEAD, the four new cases); `review-guard.mjs compare` → unchanged; `review-verdict.mjs` →
consistent.

Verdict: **PASS**.

Criteria: AC-1 to AC-7 met (AC-1 28/28, AC-2 9/9, AC-3 75/75 rerun by the reviewer; AC-7: the refusals of the hand
commit, the amend, the move back and the deletion unchanged and passing; `worktree add --detach` and `checkout
--detach HEAD~1` pass with `main` unchanged; the hook's comment names `refs/heads/main` as the only lines it judges).

Findings (each a note, none blocking):
1. proven: the fact test's logging hook prints noise on `git branch ahead` (no `TRANSACTION_LOG`); the result is
   unaffected → `outcome.md` → Open point 5 (D-092).
2. proven: `outcome.md` described AC-4's first command and an ENOENT run after the ticket's AC-4 was amended →
   fixed by the main session (Fails before, Deviation 1).
3. proven: the fixture is byte for byte a0.6.0's hook; no change.
4. guessed: git 2.53 on the seat is untested; steps 6.8 and 6.7 show it (the ticket's Risk, `outcome.md` →
   Unmeasured); no change.

Taste: T-29 yes for each new test of the changed mechanism (the fact test is a probe of git, passing before and after
by design); T-30 yes.
