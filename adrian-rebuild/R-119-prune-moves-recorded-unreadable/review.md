<!-- PL: Recenzja ticketu R-119 (dzienny prune przenosi folder zapisany w rekordzie joba, którego statusu Git nie
odczyta). Runda 1 (30.11, dzień, recenzent na effort high jako pierwszy z pięciu ticketów pomiaru D-161 (c)): PASS,
kryteria AC-1–AC-7 spełnione, dwie uwagi bez znaleziska blokującego. Uwaga o projekcie typu workspace z kilkoma
repozytoriami zostaje otwartym punktem 1 w `outcome.md` (D-092), z pytaniem do Adriana o osobny ticket; uwaga o wyścigu
`existsSync`/`realpathSync` jest odrzucona z powodem. Stan: recenzja zamknięta po jednej rundzie. -->

# R-119 review

## Round 1 (2026-11-30, by day)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session committed D-160 and D-161 (`1d828b7`, no code),
  then ran `gate.mjs --out node_modules/.rebuild-review/R-119.gate` → exit 0, 1633/1633 (398.3 s), and `fails-before.mjs
  --out node_modules/.rebuild-review/R-119.fails` → exit 0 (the move test and the branch test fail at `HEAD`, 17 of 19
  pass).
- Reply: `rebuild-reviewer` at effort `high` (D-161 (c), the first of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-119.diff` and `taste.md`: 17 tool calls, 155 s, 60,391 tokens by the harness's
  count; `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-29, each new test fails at
  `HEAD` only on the `GIT_FAILED` of the unlanded read, with no assertion error; T-30, the comments give the reasons
  (D-146 (6), D-139, A-001); T-01, the new catch is one explicit condition and rethrows every other error; T-25, which
  error reads as no checkout stays in `src/runtime/pruning.ts`; T-28, two tests fail at `HEAD`, and the move loses
  nothing (every file byte for byte, an empty second run, the branch's tip kept).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: in a workspace project with several repositories, a pass reads every job's unlanded work but takes only its own candidates, so the pass of `a` still fails with `GIT_FAILED` for `b`'s recorded folder when `a`'s job folder sorts first; no regression from `HEAD` | no change in this ticket: it follows Change 2's "a candidate of the pass"; no ticket of `## Tickets` rewrites the prune, so it stays as `outcome.md` → Open point 1 (D-092), with the question to Adrian whether a fix ticket follows |
| 2 | note · guessed: `unregisteredChanges` takes the real path with `realpathSync` after `existsSync`, so a folder removed between the two calls throws a filesystem error instead of the `GIT_FAILED` | rejected: the race needs the folder removed inside the worktree lock, which Limen's writers of that root take; a removal by hand at that instant ends the step with the filesystem error, named, and nothing is lost (T-01); a change of code would cost a round for a case no test can make happen |

No finding to fix, so the round closes with no further round.
