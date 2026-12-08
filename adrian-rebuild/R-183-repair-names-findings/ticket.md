<!-- PL: Ticket R-183 (A-035, A-073; D-236 (1), D-238 (4), D-242 (3)): naprawa i ponowna recenzja dostają ścieżkę
ustaleń recenzji ręcznie, przez `--note` koordynatora. Zmiana: zadanie naprawy (worker przejmujący gałąź) i ponownej
recenzji nazywa kod: `filing.path` najnowszego rekordu recenzenta ticketu z werdyktem na tej gałęzi, jako
`main:<ścieżka>`, sprawdzaną na HEAD `main`; niezłożona recenzja odmawia spawnu; `limen continue` pracującego joba po
złożonym FAIL dostaje tę samą linię; podręcznik i teksty ról przestają podawać ścieżkę ręcznie. Stan: ready na następny
przebieg, tryb delegated. -->

# R-183 Repair and re-review tasks name the filed findings

## Problem

D-238 (4), quoted from `plan.md`: "R-183 (S, after R-182 and R-070) "Repair and re-review tasks name the filed findings"
(A-035, D-236 (1)): the path from the filed review's record, A-073's check of a path that only `main` holds, and the
manual's step 6 and the role texts that name the path by hand."

D-242 (3), quoted from `plan.md`: "R-183: the prior findings of a repair (a worker spawn that takes over the reviewed
branch, R-181 Decision (2)) and of a re-review are the `filing.path` of the ticket's newest reviewer record with a
verdict whose candidate is on that branch; a filing that is not `filed` refuses the spawn (exit 1, `next` the step that
files it, R-070); the task names it `main:<path>`, and A-073's check is that the path exists at `main`'s HEAD, where
`git show main:<path>` reads it (points 15 and 16); a `limen continue` of the ticket's writing job after a filed FAIL
gets the same line before the coordinator's instruction (T-05 3a: "with the reviewer's findings as its brief")."

R-182's review, round 1 (`adrian-rebuild/R-182-task-from-ticket/review.md`), note 3, given here under D-092: "for a
worker of a `planned/` ticket, `--seam` is checked at the base before the start commit, so a seam inside the ticket's
own folder passes under `planned/` and is refused under `active/`".

Facts at the commit of R-182 (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. A reviewer's record holds `filing` (R-070, `src/job/record.ts` `Filing`): `pending`, `filed` (with `path`, the file
   in the ticket's folder on `main`, and `commit`) or `not filed`; `src/job/filing.ts` files it; `limen show` and the
   wake name `Filed: <path> in <commit>` (`src/job/listing.ts`, `src/job/wake-text.ts`).
2. Since R-181 a worker of a ticket spawned while the ticket's newest finished worker holds unlanded work takes that
   work over as a repair, and a reviewer reviews that worker's branch; since R-182 their tasks are built by code from
   the ticket (`src/job/spawning.ts` `ticketTask`) with no findings section.
3. `templates/manual.md` step 6 gives the path by hand: "repair with `limen spawn worker FNNN --note 'Fix the blocking
   findings in main:<path>.'`" and "A re-review names the findings file"; `templates/reviewer.md:18` tells a re-review
   "whose task names an earlier findings file (`review-<n>.md`)" to read it with `git show main:<path>`.
4. Land's refusal `REVIEW_FAILED` (`src/job/land-conditions.ts`) already names `main:<filing.path>` in its `next`, and
   R-178's `REVIEW_GIVEN` (`src/job/continuation.ts`) builds "Address the blocking findings of review <id> in
   main:<path>." from the filing.

Rules: A-035, A-073, T-05 3a, T-07, T-09 (budget), T-25 (one reader of the filed path), T-37, T-38.

## Change

1. Tests first, failing at the commit of R-182:
   - `test/job/spawning.test.ts`: the task of a repair (a worker spawn that takes over a branch whose newest reviewer
     record has a filed verdict) and of a re-review hold a section `## Prior findings` with `main:<path>` of that
     filing, after the ticket's sections; a first worker and a first review hold none.
   - `test/cli/spawn.test.ts`: a repair or a re-review whose newest review of the branch is `pending` or `not filed`
     exits 1 (`FINDINGS_NOT_FILED`), its `next` the step that files it (`limen seat sweep`, as R-070's runner retries,
     or null with the reason when it is `not filed`), and leaves the snapshot identical; a filed path that `main`'s
     HEAD does not hold exits 1 (`FINDINGS_NOT_ON_MAIN`, A-073) and writes nothing.
   - `test/cli/continue.test.ts`: `limen continue` of the ticket's writing job after a filed FAIL puts the `Prior
     findings: main:<path>` line before the coordinator's instruction; after a PASS or with no review, the instruction
     alone.
   - `test/cli/spawn.test.ts`: a worker of a `planned/` ticket checks `--seam` at the commit its job starts from, the
     start commit (R-182 note 3).
   - `test/runtime/context-message.test.ts`: the manual's step 6 names no hand-written findings path and stays within
     the budget.
2. `src/job/spawning.ts`: one reader of a branch's newest filed review (T-25 (1), shared with the readers of fact 4
   where they read the same thing), the section `## Prior findings` (literal heading, Decision (1)), the two refusals,
   and `--seam` checked at the job's real base.
3. `src/job/continuation.ts`: the same line before the coordinator's instruction after a filed FAIL.
4. `templates/manual.md` step 6 and `templates/reviewer.md:18`: the path comes from the task, not the coordinator
   (T-09: the words replace words).
5. `src/registry.ts` (the refusals), `docs/commands.md` and `docs/jobs.md`.

## Out of scope

- The owner's decisions in the task: R-179.
- Escalation after the rounds: R-178 (done).

## Acceptance

- AC-1: `node --test test/job/spawning.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/cli/continue.test.ts` → exit 0.
- AC-4: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-183.fails
  test/job/spawning.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` → exit 0; its run in `outcome.md` →
  `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-183.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings src/job/spawning.ts src/job/continuation.ts src/registry.ts
  test/job/spawning.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts` → exit 0; `node
  adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8 (judgment): a repair's and a re-review's findings path comes from the filed review's record and is checked on
  `main`; no role text or manual step asks the coordinator to write it.

## Migration

None: a task is written at its spawn.

## Risk

- A repair cannot start while its review is still being filed: the refusal names the sweep that files it, so the wait
  is bounded by R-070's runner.

## Rollback

`git revert $(git log --format=%H --grep='^R-183:' adrian-rebuild)`; nothing on disk changes format.

## Decisions

- 2026-12-08 (settled by the night run of 2026-12-07/08 under D-183 and D-186 while writing this ticket from D-242 (3)
  after R-182; night defaults, for Adrian to confirm in the morning):
  (1) The findings are a section `## Prior findings` of the task, after the ticket's sections and before the seam and
  the lead, holding `main:<path>`, since R-182 left no empty slot and adds a section per part (D-242 (2)).
  (2) The refusals' codes are `FINDINGS_NOT_FILED` and `FINDINGS_NOT_ON_MAIN`, exit 1; a `pending` filing's `next` is
  the sweep that retries it, a `not filed` one's is null with the reason on stderr (T-37).
  (3) R-182's review note 3 is fixed here (D-092).
