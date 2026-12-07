<!-- PL: Ticket R-177 (A-015, T-06, D-235): ponowna recenzja ma zachować kandydata i kryteria, a `met` poza zakresem
ścieżek ma przechodzić z poprzedniej recenzji. Dziś kontynuowany recenzent nie ma kandydata (więc jego koniec nie daje
werdyktu), czyta ticket od nowa bez stałych osądów i drukuje „removed AC-tests”; nowa recenzja pyta o każdy osąd, także
taki, którego zakresu delta nie dotknęła. Zmiana: kontynuacja recenzenta bierze kandydata i kryteria z rekordu rodzica;
recenzja ticketu przenosi `met` osądu z zakresem, gdy delta od poprzedniej recenzji go nie dotyka; `AC-tests` oceniany
zawsze. Stan: napisany 7.12, tryb delegated. -->

# R-177 A re-review keeps its candidate and criteria, and a `met` outside a scope carries over

## Problem

D-235 (2) (`plan.md` → Decisions, settled by `limen-rebuild-88` under D-183): "R-177 'A re-review keeps its candidate
and criteria, and a `met` outside a scope carries over': a continued reviewer carries its parent's candidate and
recorded criteria (R-064 Decision 12 (7)), the criteria line with them, and T-06's carry-over (R-063 Decision 8, R-064
Decision 3) with the AC-tests scope".

T-06 (`taste.md`): "every `Judgment` ID has an answer for the tip being merged. A `Judgment` may declare a path scope in
the ticket (`Judgment [paths: …]: …`); code carries a `met` over from the previous review when the delta touches no path
in that scope. A `Judgment` without a scope is judged every time. The fixed judgments of A-031 (5) get automatic scopes
(tests, `docs/`)." Its Check: "tests for a carry-over outside the scope, a required answer inside it, a judgment with no
scope". A-015's Decision (L2): rounds are counted per ticket across jobs and continuations.

R-064 (`R-064-review-verdict/ticket.md` → Decisions): Decision 1, the review copies the reviewed job's `criteria` and
`criteriaCommit`; Decision 2, it asks the `judgment` criteria and the fixed judgments; Decision 3, "`AC-docs` is recorded
with `paths: ["docs/"]`, `AC-tests` with none (judged every time); the carry-over of a `met` is R-069's, which knows the
previous review of a ticket"; Decision 5, a PASS with an asked ID unanswered, `not met` or `unknown` is no verdict;
Decision 12 (7), "a continued reviewer has no `candidate`, so its `done` is no verdict with that reason; carrying the
candidate into a continuation is R-069's or R-071's". R-064 `outcome.md` → Open point 1: a continuation's criteria are
R-063's copy with no fixed judgments, the sweep's quota resume too. The note of `## Tickets` on R-177 (R-064 `review.md`
→ Round 1, note 4): a continued reviewer prints "criteria of <ticket> changed since job <parent>: removed AC-tests",
since `criteriaChange` compares the parent's criteria, which hold the fixed judgments, with the ticket read again.

Facts at `843606bc`:
1. `src/job/continuation.ts`: the plan reads the parent's ticket again for every role (`continuedCriteria`, R-063
   Decision 7) and prints `criteriaChange(parent.record, criteria)`; the continuation's record gets no `candidate`
   (`createJob` in `src/job/creation.ts` writes `candidate: job.candidate ?? null`). `src/job/verdict.ts`
   (`reviewVerdict`) gives no verdict for a null candidate ("the record names no candidate …").
2. `src/job/criteria.ts` `reviewCriteria`: the reviewed job's criteria (`newestOnBranch`) plus `AC-tests`, and `AC-docs`
   when `docs/` changed between that job's base and the candidate; every `judgment` is asked
   (`src/job/spawning.ts` `reviewTail`, "Answer each criterion on a line of its own"). No code carries a `met` over.
3. `src/spec/acceptance.ts`: a Judgment's `paths` are parsed (`[paths: …]`, a folder ends in `/`); `AC-docs` has
   `paths: ["docs/"]`, `AC-tests` none. `criterionLine` renders a criterion, which `criteriaChange` compares.
4. `src/job/finalize.ts` records `review` (`{ verdict, sha, reason, answers, findings }`) in a reviewer's `done`
   transition from its result, its `candidate` and its asked IDs. `src/job/rounds.ts` counts a review with a verdict as
   one round of its ticket, by the ticket's number, across live and archived records.

Rules: T-06, A-015, A-031 (5), T-38 (validate before any write), T-25 (1) (one place decides), D-079 (a record refuses a
field it does not know).

## Change

1. Tests first, failing at `843606bc`:
   - `test/cli/continue.test.ts`: a continued reviewer's record holds its parent's `candidate`, `ticket`, `criteria`
     (the fixed judgments included) and `criteriaCommit`; the continuation prints no "criteria of … changed" line even
     when the ticket's criteria changed on `main` since; its `done` with a reply in the form gives a verdict on that
     candidate. A continued worker still reads its ticket again and prints the line (R-063 Decision 7, unchanged).
   - `test/cli/spawn.test.ts`: a review of a ticket whose previous review (a reviewer record of the same ticket number
     with a verdict) answered `met` for a Judgment with `[paths: lib/]`, at a candidate that is an ancestor of the new
     one, with a delta that touches no path under `lib/`: the ID is not asked, the task names it as carried with the job
     and the sha it comes from, and the record holds it; the same with a delta that touches `lib/x`: asked; a Judgment
     with no scope: asked; `AC-tests`: always asked; `AC-docs` with a delta outside `docs/`: carried; a criterion whose
     line changed since that review: asked; a previous candidate that is no ancestor of the new one: nothing carried; a
     previous answer `not met` or `unknown`: asked.
   - `test/job/finalize.test.ts`: a reviewer's `review.answers` holds each carried ID as `met`, its evidence naming the
     job and sha it was carried from, beside the reviewer's own answers; the verdict rules of R-064 Decision 5 apply to
     the asked IDs alone, unchanged.
   - `test/job/record.test.ts`: the reviewer record's new field reads, and a malformed one is BAD_DATA.
2. `src/job/continuation.ts`: a reviewer's continuation takes `candidate`, `ticket`, `criteria`, `criteriaCommit` and the
   carried IDs from its parent's record and reads no ticket, so it prints no criteria line; every other role as before.
3. One function decides the carry-over at a review's spawn (`src/job/criteria.ts` or a module beside it): the previous
   review is the newest reviewer record of the same ticket number, live or archived (the reads of `src/job/rounds.ts`),
   whose `review.verdict` is not null; for each `judgment` of the new review that has `paths`, whose `criterionLine`
   equals the one in that review's criteria, and that review answered `met`, the `met` carries over when that
   review's candidate is an ancestor of the new candidate in the repository and `git diff --name-only <old> <new>`
   names no path under any of its paths. A carried `met` is carried again by the same rule. `AC-tests` has no paths, so
   it is asked every time (Decision 2).
4. The reviewer's record holds the carried IDs from its creation (a new optional field, each `{ id, job, sha }`);
   `reviewTail` (`src/job/spawning.ts`) asks only the other judgments and adds one line per carried ID after them;
   `finalizeJob` puts each carried ID into `review.answers` as `met` with that evidence, so every Judgment ID has an
   answer for the candidate (T-06) in one place, which `limen show` prints as it prints the others.

## Out of scope

- The prior blocking findings of a re-review and the path of the filed review in its task: R-183.
- `limen land`'s conditions, a PASS for exactly the tip among them: R-071.
- `limen escalate` and the owner's resolution: R-178.
- A refusal of a continued reviewer whose branch moved past its candidate: its verdict names the candidate's sha, and
  R-071's land takes a PASS only for the tip.

## Acceptance

- AC-1: `node --test test/cli/continue.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/job/finalize.test.ts` → exit 0; `node --test test/job/verdict.test.ts` → exit 0.
- AC-4: `node --test test/job/record.test.ts` → exit 0; `node --test test/cli/show.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-177.fails
  test/cli/continue.test.ts test/cli/spawn.test.ts test/job/finalize.test.ts test/job/record.test.ts` → exit 0; its run
  in `outcome.md` → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-177.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings src/job/continuation.ts src/job/criteria.ts src/job/spawning.ts
  src/job/finalize.ts src/job/record.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8 (judgment): one function decides a carry-over; a carried `met` needs an earlier review's `met` of the same
  criterion line, a candidate that is an ancestor, and a delta outside every path of its scope; `AC-tests` is never
  carried; a continued reviewer reads no ticket.

## Migration

None: the reviewer record's carried IDs are a new optional field, so every record on disk reads as before; a reviewer
record written before this change carries nothing to a later review but its `met` answers, which the rule reads.

## Risk

1. A scope that a ticket declares too narrow lets a `met` carry over a change that matters; the scope is the ticket's
   own, which the review of the ticket's text judges (T-06), and `AC-tests` stays asked every time.
2. A rebased branch carries nothing (no ancestor), so its review asks every judgment again: more tokens, no false `met`.

## Rollback

`git revert $(git log --format=%H --grep='^R-177:' adrian-rebuild --)`. The older reader refuses a reviewer record with
the new field (D-079), so a project that ran a review after the deploy sets those records aside first, as `docs/jobs.md`
says for a record that does not parse.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-91` under D-183 and D-186, how a decided fix is built; the inventory's point 6
  and the reading of D-235 (2); none turning on what only Adrian knows or values): (1) a continued reviewer reviews its
  parent's candidate against its parent's criteria: a continuation of a reviewer is a resume of the same review (the
  sweep's quota resume, or the coordinator's after a reply with no verdict), and a new tip gets a new review spawn.
  (2) `AC-tests` keeps no scope and is asked every time, as R-064 Decision 3 settled; T-06's "automatic scopes (tests,
  `docs/`)" keeps `docs/` for `AC-docs`. No set of paths names a project's tests in every language, and a guessed one
  would carry a `met` over a removed or weakened test, a silent false success; `taste.md` → T-06 records it (2026-12-07).
  (3) The previous review is found by the ticket's number, as rounds are (R-069 Decision (1)), and it may be a FAIL: its
  `met` answers are evidence about their scope whatever the verdict. (4) The carry-over is decided at the spawn and
  recorded, so the task, the verdict and `limen show` read one decision; the reviewer's own answer to a carried ID, if
  it gives one, is ignored as an answer to an ID not asked (R-064 Decision 4).
