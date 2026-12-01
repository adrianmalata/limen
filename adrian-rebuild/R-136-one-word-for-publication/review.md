<!-- PL: Recenzja ticketu R-136 (folder joba „tworzony”, znalezisko grupy „udostępniane”, `limen group share`, skan
identyfikatorów T-18). Runda 1 (1.12, dzień, recenzent na effort high): PASS, AC-1–AC-6 spełnione, pięć uwag bez
blokującej, wszystkie bez zmian (słowo w komentarzu `recovery.ts` zostaje otwartym punktem). Przebieg implementera
unieważniony przez `compare --git` tylko za brak ścieżki źródłowej w `## Change` i przyjęty decyzją D-188. Stan:
recenzja zamknięta po jednej rundzie. -->

# R-136 review

## Round 1 (2026-12-01, by day, `limen-rebuild-63`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → exit 1, void (z. 14), only for the index's
  `R100 src/job/publication.ts -> src/job/creation.ts`, whose source Change 1 did not name; HEAD, the refs, git's
  config, hooks and the reserved paths unchanged. Accepted as D-188 (settled by the session under D-183, D-186, from
  the precedents D-035, D-089, D-099, D-158): Change 1 names the source, a new `snapshot --git`, `compare --git` → exit
  0. The main session ran `gate.mjs` → exit 0, 1927/1927 (402.7 s), and `fails-before.mjs` → exit 0 (13 of 324 at
  `HEAD`).
- Reply: `rebuild-reviewer` at effort `high`: 35 tool calls, 134 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-6 met; five notes, no blocking finding. Taste questions: T-18 yes, T-29 yes, T-30 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: `src/runtime/recovery.ts:8` still says a recovery claim's directory "is published atomically" | no change: Change 1 covers a job, a record and a continuation, and the scan reads identifiers; `outcome.md` → Open point 1 names it for the ticket that next touches recovery |
| 2 | note: the GitHub review's check reads both prefixes only through the job archive the prune fills | no change: the per-prefix test proves the check sees both |
| 3 | note: the `.publishing-` case of the prune test fails at `HEAD` only on the reason's word | no change: it guards the old prefix against a regression; the `.creating-` case fails on the mechanism |
| 4 | note: the diff holds the main session's edit of Change 1 and D-188 | no change: bookkeeping after the void, recorded as D-188 |
| 5 | note, guessed: `OldWord`'s `type: "text"` is the rest of the words only as the last positional, which only a comment says | no change: its one use is last, and the parser's rule is the shared one |

The review is closed after one round.
