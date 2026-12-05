<!-- PL: Recenzje R-159 przez rebuild-reviewer (effort high, D-177). Runda 1 (5.12, po usunięciu przez Adriana
zbłąkanego pliku i zielonej bramce): PASS, wszystkie kryteria spełnione, siedem uwag; sześć do poprawy przez świeżego
implementera (Decyzja 17: literówka w komentarzu, zdanie w docs/jobs.md, sprzątanie worktree po drugiej utracie,
asercja testu sweepa, brak odczytu czubka przy końcu failed/stopped, nieczytelny rekord rodzica), jedna odrzucona
(zgadywany wyścig, który łapie R-162). Runda 2: PASS, pięć uwag; dwie poprawione w outcome.md, jedna
odrzucona, jedna do otwartych punktów. Stan: zamknięta. -->

# R-159 review

## Round 1 (2026-12-05, `rebuild-reviewer`, effort `high`)

Guard: `node adrian-rebuild/tools/review-guard.mjs compare node_modules/.rebuild-review/R-159.before` →
"review-guard: unchanged", exit 0. Verdict check: `node adrian-rebuild/tools/review-verdict.mjs
node_modules/.rebuild-review/R-159.reply adrian-rebuild/R-159-criteria-runs-at-done/ticket.md` → "consistent", exit 0.

Verdict: `PASS`.

| Criterion | Answer |
|---|---|
| AC-1 | met: `test/job/criteria-runs.test.ts` 6 of 6; the stray file gone |
| AC-2 | met: the seven files alone, 279 tests, 0 fail |
| AC-3 | met: `fails-before.mjs` exit 0, 24 failing tests at `HEAD`, all the ticket's |
| AC-4 | met: the gate of 15:20, exit 0 |
| AC-5 | met: Biome inside the gate; `check.mjs` 0 errors |
| AC-6 | met: outside the job's scope, one scope per command ended at its limit, the allow-listed environment, the output only as a tail, a run with exit codes final |

| # | Finding | Handling |
|---|---|---|
| 1 | note · proven: a comment of `src/job/record.ts` lost a space ("job:the") | fix (Decision 17 (1)) |
| 2 | note · proven: `docs/jobs.md` says a run with results is final, `isFinal` counts only passed and failed | fix (Decision 17 (2)) |
| 3 | note · proven: after a second loss the run's worktree and temporary folder stay for good | fix (Decision 17 (3)) |
| 4 | note · proven: the sweep's grace test never asserts the pending run, so it would pass with none | fix (Decision 17 (4)) |
| 5 | note · observed: a failed or stopped end whose tip cannot be read gets a side failure for a run that is never due | fix (Decision 17 (5)) |
| 6 | note · guessed: a detached process could commit after the tip is read | rejected: the scope ends right after, and R-162 compares a run's tip with the branch's newest |
| 7 | note · observed: an unreadable parent record leaves the done job with no run | fix (Decision 17 (6)) |

Taste answers: T-29, the first runner test folds several mechanisms into one comparison (no finding; kept, since it
fails for one reason at `HEAD`); T-30 and T-18 met.

## Round 2 (2026-12-05, `rebuild-reviewer`, effort `high`, on fix round 1)

Guard: `node adrian-rebuild/tools/review-guard.mjs compare node_modules/.rebuild-review/R-159-2.before` →
"review-guard: unchanged", exit 0. Verdict check: `node adrian-rebuild/tools/review-verdict.mjs
node_modules/.rebuild-review/R-159-2.reply adrian-rebuild/R-159-criteria-runs-at-done/ticket.md` → "consistent", exit 0.

Verdict: `PASS`. AC-1–AC-6 met (the gate after the fixes: product 2937/2937, tools 722/722; `fails-before.mjs` 27 of
408 at HEAD).

| # | Finding | Handling |
|---|---|---|
| 1 | note · proven: Decision 17 (1)–(6) each done, only in the files they name | confirming |
| 2 | note · proven: `outcome.md` stale (the earlier `fails-before` run; Deviation 1 and Open point 5 on the stray file) | fixed in `outcome.md` |
| 3 | note · observed: a removal that keeps failing after a second loss keeps the run `pending`, named by every sweep | rejected: visible (T-01), and no run is recorded with a leftover; `outcome.md` → Open point 7 |
| 4 | note · observed: `outcome.md`'s fix 3 says a failed removal throws, but the moved folder's deletion stays best-effort | fixed in `outcome.md` |
| 5 | note · observed: three comments cite "review round 1 note N" without the ticket's ID (T-30) | `outcome.md` → Open point 8: no ticket rewrites those lines; the next change of either file adds "R-159" |

The round's fixes touch only `outcome.md` and `review.md`, so it closes with no further round (D-053 (2)).
