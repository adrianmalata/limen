<!-- PL: Recenzja ticketu R-152 (trasy ról z pliku właściciela `routes.json` opublikowanej kopii, flagi trasy
odrzucane, trasa koordynatora z pliku zamiast pliku seata). Runda 1 (4.12, noc, drugi przebieg, recenzent na effort
high): PASS z czterema uwagami; poprawka F1 (komunikat o nieczytelnym pliku tras bez roli i pola, jak przy limitach)
idzie do rundy poprawek, wycofanie rekordu z nowym polem dopisane do `## Rollback` przez sesję główną, uwagi o
promptach zespołów grup i o module research trafiają do notatek R-077 i R-078. Runda 2 (po poprawce F1): PASS z dwiema
uwagami, bez zmiany (`next` startu koordynatora przy nieczytelnym pliku zostaje otwartym punktem 7). Stan: recenzja
zamknięta po dwóch rundach i jednej rundzie poprawek. -->

# R-152 review

## Round 1 (2026-12-04, in the night, run 2)

- Before: the implementer replied `DONE` with deviations 1–8; `review-guard.mjs compare --git` → within its limits,
  exit 0. The main session ran `gate.mjs` → exit 0, 2694/2694 (582.7 s), and `fails-before.mjs` in two calls by
  `ticket.md` → Decision 8 → exit 0 each (2 of 7 tests in `test/s8-groups.test.ts`; 281 of 762 in the other 29 files),
  and put the runs into `outcome.md`; the deviations accepted as night defaults (`ticket.md` → Decision 7).
- Reply: `rebuild-reviewer` at effort `high`: 46 tool calls, 343 s, 184,096 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; four notes, no blocking finding. Taste questions: T-18, T-29, T-30, T-14 yes;
  T-40, T-41 no (no owner wait, no new command).

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, proven: after a rollback by `## Rollback` the older release cannot read a record this change wrote, since its validator refuses the unknown `route.timeout` (`HEAD`'s `src/job/record.ts:1345`, `src/boundary.ts:345-349`); `## Rollback` does not say so | fixed by the main session in `ticket.md` → `## Rollback`, as R-029's says: the record changes additively (`## Stages` → conventions, D-079), so a record with the new field is `BAD_DATA` to the older release and the rollback of a format change is the snapshot of `## Deployment` 0.1; the `changes.md` entry's Rollback names it |
| 2 | note, proven: a routes file that exists but cannot be read makes the coordinator's context message fail with `ROUTE_MISSING` saying "every worker start refuses until the owner sets worker's …", since `ignoredRoutes` reads it as the worker's role (`src/project/routes.ts:191`) | fix → F1 (`ticket.md` → Decision 9): the unreadable file's message names the file and the reason and that the owner changes it through `land-owner`, with no role and no field, as `src/project/limits.ts` words its unreadable file; `jobRoute`, `coordinatorRoute` and `ignoredRoutes` give it alike |
| 3 | note, observed: `templates/coordinator.md:6` and `templates/group-member.md:6` still tell a team to launch workers "with `limen spawn` and your route", which spawn now refuses; `outcome.md` → Open point 1 | no change here: groups are R-077's (Out of scope, Decision 3); a note under `plan.md` → `## Tickets` → R-077 (D-092) |
| 4 | note, observed: the research manual still asks for two researchers for "more than one opinion", while both now run on the one `researcher` entry, so both opinions come from one model (`templates/modules/research/manual.md:1-5`) | no change here: a note under `plan.md` → `## Tickets` → R-078, which rewrites the research module (D-092); listed for Adrian in the morning, since a second opinion from another model is a capability A-030's one entry per role removes |

## Fixes after round 1

- A fresh `rebuild-implementer` (night, D-026) fixed F1: `readRoutes` refuses an unreadable file with "<file> cannot
  be read: <reason>; the owner changes it through the owner channel's land-owner" under its caller's code; two new
  tests in `test/project/routes.test.ts` failed before the fix on the role-naming clause; `outcome.md` → Open point 7
  (the start tool's `next` for an unreadable file). `compare --git` (a new snapshot after the `ticket.md` change,
  D-035) → within its limits, exit 0.
- The main session: `gate.mjs` → exit 0, 2696/2696 (575.0 s); the second call of Decision 8 again → exit 0 (281 of 762
  tests fail at `HEAD`); the first call's files did not change.

## Round 2 (2026-12-04, in the night, run 2)

- Reply: `rebuild-reviewer` at effort `high`: 43 tool calls, 313 s, 78,387 tokens; `review-guard.mjs compare` →
  "unchanged", exit 0; `review-verdict.mjs` → "consistent", exit 0.
- Verdict: **PASS**. AC-1–AC-7 met; two notes, no blocking finding. Taste questions: T-29, T-30, T-18, T-14 yes;
  T-40, T-41 no.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note, observed: for an unreadable routes file the start tool's `next` still says "the owner sets the coordinator entry of <file>", not to repair the file (`seat/coordinator.ts:124-125`); `outcome.md` → Open point 7 | no change in this ticket: the wording of a `next` in a rare case, non-blocking, and the message itself names the file and the reason since F1; `outcome.md` → Open point 7 for gate 5.6, where a later ticket of the start tool may reword it |
| 2 | note, proven: Decision 9 (F1) is met, in `jobRoute`, `coordinatorRoute` and `ignoredRoutes` alike (`src/project/routes.ts:146-159,197`) | no change: a confirmation |
