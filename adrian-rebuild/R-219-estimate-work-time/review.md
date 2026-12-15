<!-- PL: Recenzja R-219 (estymata jako czas pracy z podstawą). Runda 1 (15.12, dzień): PASS, kryteria AC-1–AC-6
spełnione, sześć uwag bez blokujących; uwaga 1 (lista czytałaby rekordy z worktree joba, a nie z korzenia projektu)
i uwaga 5 (nieaktualny komentarz) idą jako Decyzja 5 ticketu do świeżego implementera, bo to poprawki kodu; uwaga 2
do notatek R-237, reszta bez zmian z powodem. Runda 2: PASS, dwie uwagi o korzeniu projektu do otwartych punktów.
Stan: zamknięta w rundzie 2. -->

# Review of R-219

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `DONE` (six deviations, three open points in `outcome.md`); `compare --git` →
  "within its limits". The gate → exit 0 (4254/4254, tools 872/872). `fails-before.mjs` with the six changed test files
  → exit 0: 28 of 209 tests fail at HEAD. Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; six notes, none blocking; T-18, T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `ticket new --estimate` reads the records from `repoRoot(cwd)`, while the numbering reads job folders from `LIMEN_CONTEXT_ROOT`; run in a job's worktree, the list would say no closed ticket has a work time while the project's records hold them | fix: Decision 5 (a), since a list that says "none" over records it did not read misleads (T-01), and `limen forecast` and `limen stats` read through `limenRoot` already |
| 2 | note · observed: a damaged record is named on `Not read:` only in the archive, since one in `.limen/jobs/` makes every `ticket new` refuse with `BAD_DATA` through the numbering (Deviation 4, Open point 1) | to R-237's notes (D-092): D-269 (4) (b) has R-237 word the step for a damaged record from the commands that read one, and the numbering's read is one |
| 3 | note · observed: the `--estimate` help leaves out "such as 45m, 6h or 2d" (Deviation 1) | no change: the help's width test (T-10) refuses the longer line, and `BAD_ESTIMATE` names the examples |
| 4 | note · observed: with `--estimate`, an unmigrated project exits `NOT_MIGRATED` before a too-long title's `TICKET_CHECK_FAILED` | no change: the read must come before the write (Change 5), nothing is written either way (T-38), and the project must be migrated before any ticket |
| 5 | note · observed: `heldAtHead`'s comment (`src/spec/ticket-moves.ts:636-637`) says a first commit "takes any estimate", and it now needs a basis too | fix: Decision 5 (b), since the round changes the code anyway |
| 6 | note · observed: "a ticket with no estimate needs no `## Estimate`" has no new test of its own | no change: every existing commit test of a ticket with no estimate passes under the new rule, and that is the sub-case |

## Round 2 (2026-12-15, by day)

- Before: a fresh `rebuild-implementer` with `ticket.md` (Decision 5), `review.md`, `outcome.md` and the diff →
  `DONE`, one deviation (the list reads `LIMEN_CONTEXT_ROOT` first, since `limenRoot` reads it only in a group),
  settled as Decision 6; `compare --git` → "within its limits". The gate → exit 0 (4255/4255, tools 872/872).
  `fails-before.mjs` with the six changed test files → exit 0: 29 of 210 tests fail at HEAD. Then `snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`); `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict
  **PASS**: AC-1–AC-6 met; two notes, none blocking; T-29, T-30, T-10, T-22, T-25 and T-18 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: `LIMEN_CONTEXT_ROOT ?? limenRoot(cwd)` skips `limenRoot`'s check of a group's context and takes an empty value as a root, where `projectRootAt` uses `\|\|`; the same expression as `checkBranchTickets` | to `outcome.md` → Round 2, Open point 2 (D-092: no ticket rewrites the root; the expression is the one the code already uses for the same root) |
| 2 | note · observed: a job's project root is spelled three ways, and `limen forecast` and `limen stats` use `limenRoot(cwd)` alone | to `outcome.md` → Round 2, Open points 1 and 2 (D-092), one function of a job's project root (T-25 (1)) |
