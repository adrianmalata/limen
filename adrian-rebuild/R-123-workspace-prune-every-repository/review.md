<!-- PL: Recenzja ticketu R-123 (prune projektu typu workspace czyta niezarejestrowane foldery wszystkich repozytoriów
jako brak checkoutu). Runda 1 (1.12, noc, recenzent na effort high jako piąty z pięciu ticketów pomiaru D-161 (c)): PASS,
kryteria AC-1–AC-5 spełnione, dwie uwagi bez znaleziska blokującego; obie opisują zachowanie, które ticket (`## Risk`)
i `outcome.md` (otwarty punkt 2) już nazywają, więc nic się nie zmienia. Stan: recenzja zamknięta po jednej rundzie. -->

# R-123 review

## Round 1 (2026-12-01, night)

- Before: `rebuild-implementer` finished with `DONE` (no `BLOCKED`); `review-guard.mjs compare --git` → "the
  implementer's run is within its limits", exit 0. The main session ran `gate.mjs --out
  node_modules/.rebuild-review/R-123.gate` → exit 0, 1654/1654 (392.8 s), and `fails-before.mjs --out
  node_modules/.rebuild-review/R-123.fails test/runtime/pruning.test.ts` → exit 0 (the new test fails at `HEAD` with
  `GIT_FAILED`, 19 of 20 pass).
- Reply: `rebuild-reviewer` at effort `high` (D-161 (c), the fifth of five tickets) with the ticket,
  `node_modules/.rebuild-review/R-123.diff` and `taste.md`: 12 tool calls, 66 s, 45,438 tokens by the harness's count;
  `review-guard.mjs compare` → "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-5 met; two notes, no blocking finding, no `FAIL`. Taste questions: T-29, the new test
  fails at `HEAD` for one reason and the pass order is made by the job folders' names; T-30, the doc comments give
  reasons and every identifier cited resolves.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: a folder listed as unregistered before the first pass that a job registers before its own pass reads as no checkout in that pass's unlanded read; `keptCandidates` then reads it as registered and throws, so the prune fails rather than hide work | no change: it is the ticket's `## Risk`, and the outcome is the safe one (T-01) |
| 2 | note · observed: a `git worktree list` that fails for any repository now ends the prune before any pass, where at `HEAD` the passes before it ran first; the step fails with the same error and writes no stamp either way | no change: `outcome.md` → Open point 2 records it; it follows from Decision 1 (every repository listed before the first pass), and the next minute's run repeats the step |

No finding to fix, so the round closes with no further round.

Measurement (D-161 (c), ticket 5 of 5): 1 round, no `FAIL` verdict, no blocking finding, 2 notes; the reviewer's run:
12 tool calls, 66 s, 45,438 tokens. No defect found later in a part a review passed (so far).
