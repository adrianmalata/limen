<!-- PL: Recenzja ticketu R-061 (moduł `src/spec/`, wąski parser front matter, jeden parser sekcji, jeden wzorzec numeru,
furtka Picture). Runda 1 (3.12, dzień, recenzent na effort high): PASS, AC-1–AC-8 spełnione, dziesięć uwag bez
blokującej; sesja główna wkleiła swój przebieg `fails-before` do `outcome.md`, uwagę o odczycie D3 rozstrzygnęła
Decision 16, a uwagi wymagające kodu poszły do notatek ticketów R-065, R-067, R-140, R-080, R-082 i R-083 (D-092).
Stan: recenzja zamknięta po jednej rundzie. -->

# R-061 review

## Round 1 (2026-12-03, by day, `limen-rebuild-69`)

- Before: the implementer replied `DONE`; `review-guard.mjs compare --git` → exit 0 ("within its limits"); the index
  held only the seven `git mv` renames of Change 1. The main session ran `fails-before.mjs` → exit 0 (15 of 152 fail
  at `HEAD`) and `gate.mjs` → exit 0, 2539/2539 (560.7 s).
- Reply: `rebuild-reviewer` at effort `high`: 46 tool calls, 368 s; `review-guard.mjs compare` → "unchanged", exit 0;
  `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-8 met; ten notes, no blocking finding. Taste questions: T-29 yes (one borderline test that
  also pins the writer's text), T-30 mostly (note 2), T-12 yes, T-38 yes, T-25 yes.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note: land's close check reads the target's copy of a malformed active ticket, so a branch that fixes it is refused until the target's copy is fixed | no change: the ticket's Risk; R-140's migration at step 6.2 brings the seat's tickets to the narrow form |
| 2 | note, proven: two comments in `src/spec/ticket-folders.ts` (`:102`, `:187`) still name `src/project/lanes.ts` | to R-065's notes (D-092), which rewrites the ticket commands in that file |
| 3 | note: in the main session's `fails-before` run two mechanism tests fail only on their file's load | `outcome.md` → `## Fails before` says so and points to the implementer's runs before any source change |
| 4 | note, proven: `series.ts` drops a branch's or job id's last part before reading numbers, untested | to R-065's notes (D-092): `ticket new`'s numbering gets the test |
| 5 | note: hand-written ticket-number patterns remain in `src/job/spawning.ts`, `src/job/group-rounds.ts`, `src/job/job.ts`, `src/picture/activity.ts`, `hook/wake.ts` | to R-067's notes (D-092), which builds the task and label by code and reads the ticket number there; Picture's to R-080 |
| 6 | note, proven: the dynamic-import scan allows `src/spec/map-check.ts` | settled by the session as Decision 16 |
| 7 | note: `ticket.no-touches` still warns with Picture off | R-080's, as `outcome.md` → Open point 3 has it |
| 8 | note, proven: `buildModel` keeps its two "split pending" suppressions | R-082's ratchet, as for R-028, R-035, R-042 |
| 9 | note, proven: three lines hold a literal U+FEFF where the old code wrote its escape | to R-140's notes (D-092), which handles the BOM in its migration and the parser's text |
| 10 | note: `test/project/lanes.test.ts` tests `src/spec/lanes.ts` from its old path | R-083's, which names test files after their subject |

The review is closed after one round.
