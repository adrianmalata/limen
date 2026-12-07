<!-- PL: Wynik R-177 (A-015, T-06, D-235 (2)), szkic implementera z 7.12. Kontynuacja recenzenta wznawia tę samą
recenzję: bierze z rekordu rodzica kandydata, kryteria ze stałymi osądami, ich commit i przeniesione osądy, nie czyta
ticketu i nie drukuje linii o zmianie kryteriów, więc jej `done` daje werdykt. Jedna funkcja `carriedJudgments`
(src/job/carry-over.ts) decyduje przy spawnie recenzji, które `met` z poprzedniej recenzji ticketu przechodzą: tylko
osąd z zakresem ścieżek, ta sama linia kryterium, kandydat-przodek i delta poza zakresem; rekord trzyma je w polu
`carried`, zadanie wymienia je po pytanych, a `finalizeJob` dopisuje je do `review.answers` jako `met`. Stan: zrobiony
7.12, bramka 3332/3332, recenzja PASS w rundzie 1. -->

# R-177 outcome: a re-review keeps its candidate and criteria, and a `met` outside a scope carries over

Drafted by the implementer on 2026-12-07 (D-161 (a)): the tests of the ticket's scope, `npx tsc --noEmit`, `check.mjs`
and Biome; the full gate, `fails-before.mjs` and the review are the main session's.

## Done

1. **Tests first (Change 1).**
   - `test/cli/continue.test.ts`: "a continued reviewer records its parent's candidate, ticket, criteria with AC-tests
     and their commit, and names no change of the ticket's criteria on main" (the ticket's `## Acceptance` changes and
     is published before the continue); "a continued reviewer records its parent's carried judgments, and its done end
     answers each as met with the job and sha it comes from"; "a continued reviewer whose done reply is in the form
     gives the verdict on its parent's candidate". The continued worker that reads its ticket again and prints the line
     stays covered by the existing "a continuation reads its parent's ticket from the published copy again, records its
     criteria and the copy's commit, and names the IDs added, removed and changed".
   - `test/cli/spawn.test.ts`, each with a worker of a ticket and its previous review written into the job archive (a
     FAIL by default, Decision 3): `T-06:` a met of `AC-3 Judgment [paths: lib/]` carries over a delta outside `lib/`
     (the whole task golden: the asked `AC-2` and `AC-tests`, then `AC-3: not asked: met, carried from job <id> at
     <sha>; …`, and the record's `carried`); `T-06:` a delta that writes `lib/x` asks it; `T-06:` a judgment with no
     scope, `AC-tests` among them, is asked though it was met; `AC-docs` carries over a delta outside `docs/`; a
     criterion whose line changed is asked; nothing carries from a previous candidate on another branch or one the
     repository lacks (two tests); `not met` and `unknown` are asked; the newest review with a verdict is the previous
     one (an older met does not outlive a later not met, and a newer review with no verdict is passed over).
   - `test/job/finalize.test.ts`: a carried ID is in `review.answers` as met after the reviewer's own, its evidence
     naming the job and the sha; the reviewer's own `not met` for a carried ID is ignored (Decision 4) and the PASS
     stands; a PASS that leaves the asked `AC-tests` unanswered is still no verdict, with the carried met kept.
   - `test/job/record.test.ts`: a reviewer's record reads with `carried` and one without reads with none; `BAD_DATA`
     at `carried.0.sha` (a short sha), `carried.0.job` (no job ID), `carried.0.id` (no criterion ID) and
     `carried.0.answer` (an unknown field).
2. **A continued reviewer resumes its review (Change 2).** `src/job/continuation.ts`: `continuedTicket` decides what a
   continuation takes of its parent's ticket. For a reviewer: `recordedCriteria(record)` (`src/job/criteria.ts`), the
   parent's `ticket`, `criteria`, `criteriaCommit` and `carried` as its record holds them, and its `candidate`; no
   ticket's criteria are read, so no `criteria of … changed` line. Every other role reads its ticket again as before
   (`continuedCriteria`, `criteriaChange`). The plan holds one `ContinuedTicket` in place of `criteria` and
   `criteriaLine`; `createContinuation` writes the candidate.
3. **One function decides the carry-over (Change 3).** `src/job/carry-over.ts` → `carriedJudgments`: for the criteria
   of a ticket with at least one Judgment that has `paths`, the previous review is the newest record of the same ticket
   number, live or archived, whose role is reviewer and whose `review.verdict` is not null (`newestReview`, by
   `startOrder`); a judgment carries when that review answered it met, its `criterionLine` is the same, that review's
   candidate is a commit the repository holds and an ancestor of the new candidate, and `git diff --name-only
   --no-renames` between them (`changedPaths`) names no path in its scope. A scope path ending in `/` holds the paths
   below it; any other path names itself and the paths below it. The reads are those of the rounds:
   `src/job/rounds.ts` → `ticketJobRecords`, which `ticketRounds` now counts from. The spawn calls it in
   `taskCriteria` for a `--review` spawn (`withCarried`) and holds the answer (T-38 (2)).
4. **The record, the task and the end (Change 4).** `src/job/record.ts`: the optional field `carried`, each `{ id, job,
   sha }`, with its validator (the ID as the record's criteria take it, a job ID, a whole commit) and in the fields
   only a creation writes. A review's `RecordedCriteria` carries it, so `createJob` writes it with the criteria and a
   reviewer's continuation copies it. `reviewTail` asks the judgments but the carried ones (`askedOf`) and adds one line
   per carried ID after them (`carriedLine`); `finalizeJob` (`endedReview`) parses the reply against the asked IDs alone
   and appends each carried ID to `review.answers` as met (`carriedAnswer`), so `limen show` and the filing print it
   as the others.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-177.fails test/cli/continue.test.ts test/cli/spawn.test.ts test/job/finalize.test.ts
test/job/record.test.ts` → exit 0 ("fail at HEAD (exit 1)"): at `843606bc` with the new tests, 262 tests, 13 fail,
each named here with its place:

- `test/cli/continue.test.ts:991:1` a continued reviewer records its parent's candidate, ticket, criteria with AC-tests and their commit, and names no change of the ticket's criteria on main
- `test/cli/continue.test.ts:1010:1` a continued reviewer records its parent's carried judgments, and its done end answers each as met with the job and sha it comes from
- `test/cli/continue.test.ts:1025:1` a continued reviewer whose done reply is in the form gives the verdict on its parent's candidate
- `test/cli/spawn.test.ts:1918:1` T-06: a review carries a met of a scoped judgment from the ticket's previous review over a delta outside its scope, names it with the job and sha in its task after the asked ones, and records it
- `test/cli/spawn.test.ts:1973:1` a review carries AC-docs from the ticket's previous review when the delta since that review's candidate touches no path under docs/
- `test/job/finalize.test.ts:547:1` a reviewer's done end puts each carried ID into its review's answers as met, its evidence naming the job and the sha, after its own answers
- `test/job/finalize.test.ts:564:1` a reviewer's own answer to a carried ID is ignored, so a PASS that answers it not met is the verdict PASS with the carried met
- `test/job/finalize.test.ts:577:1` a reviewer that carries an ID and leaves an asked ID unanswered in a PASS gets no verdict, with the carried met among its answers
- `test/job/record.test.ts:596:1` a reviewer's record reads with its optional carried judgments, and a record without them reads with none
- `test/job/record.test.ts:613:2` BAD_DATA: a carried judgment with a short sha gives a typed error that names the field
- `test/job/record.test.ts:613:2` BAD_DATA: a carried judgment with a job that is no job ID gives a typed error that names the field
- `test/job/record.test.ts:613:2` BAD_DATA: a carried judgment with an ID that is no criterion ID gives a typed error that names the field
- `test/job/record.test.ts:613:2` BAD_DATA: a carried judgment with a field it does not know gives a typed error that names the field

The seven guards of `test/cli/spawn.test.ts` against a false carry-over pass at HEAD by design (`## Before the change`).

## Before the change

The implementer's runs at `843606bc` with the new tests (before the change in `src/`), for the record:

- `node --test test/job/record.test.ts` → exit 1, 80 tests, 5 fail: the five `carried` tests, each with `BAD_DATA`
  `carried: expected one of the fields version, id, …` (the record knows no `carried`).
- `node --test test/job/finalize.test.ts` → exit 1, 30 tests, 3 fail: the three carried-ID tests, the record read
  refusing `carried` as above.
- `node --test --test-name-pattern="continued reviewer" test/cli/continue.test.ts` → exit 1: "a continued reviewer
  whose done reply is in the form gives the verdict on its parent's candidate" ends with `verdict: null`, `reason:
  'the record names no candidate to compare the sha of line 1 with'`; the record test, then one test with the carried
  copy, failed with `BAD_DATA` for `carried` (split in two after this run, so that the first fails on what it tests).
- `node --test --test-name-pattern="previous review|newest review with a verdict" test/cli/spawn.test.ts` → exit 1,
  9 tests, 2 fail: the carry-over of `AC-3` and of `AC-docs` (the task asks `AC-3: The library holds.` and records no
  `carried`). The other seven pass at `843606bc` as they must: they guard against a false carry-over, which no code
  made before.

## Proof

From the repository root, on the final tree; the full gate is the main session's (D-161 (a)).

| Command | Exit | Tests |
|---|---|---|
| `node --test --test-concurrency=4 --test-timeout=180000 test/cli/continue.test.ts test/cli/spawn.test.ts test/job/finalize.test.ts test/job/verdict.test.ts test/job/record.test.ts test/cli/show.test.ts` (AC-1 to AC-4) | 0 | 301 / 301 pass |
| `node --test` of the other 26 files of `test/job/`, `test/structure.test.ts`, `test/references.test.ts`, `test/registry.test.ts`, `test/cli/{sweep,status,abandon,github}.test.ts`, `test/runtime/{pruning,resuming,wrapper}.test.ts` | 1 | 588 tests, 563 pass, 25 fail, all in `test/cli/github.test.ts` (below) |
| `TMPDIR=$HOME/.cache/limen-rebuild-gate node --test --test-concurrency=4 test/cli/github.test.ts` | 0 | 81 / 81 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on the AC-7 files, `src/job/{rounds,creation,carry-over,unlanded}.ts` and the four test files | 0 | 13 files |
| `node adrian-rebuild/tools/check.mjs` (AC-7) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

The 25 failures of `test/cli/github.test.ts` in the plain run are one cause: `limen github poll` refuses its state under
`TMPDIR=/tmp` (`unsafe owner or permissions on /tmp`, `GITHUB_CONFIG`, exit 4, `src/integrations/github-poller.ts`
`privatePath`), and the other tests of the file need that poll; `adrian-rebuild/tools/gate-env.mjs` gives the gate a
private `TMPDIR` for this reason. With the gate's `TMPDIR` the file passes whole (third row).

AC-8 (judgment), as checked here: `carriedJudgments` is the one decision, called once at a `--review` spawn and held;
a carried `met` needs the previous review's `met` (`metLines`) of the same `criterionLine`, a candidate the repository
holds that is an ancestor (`descends`), and a delta outside every path of the scope (`touches`); `AC-tests` has no
`paths`, so `scopeOf` never offers it; a continued reviewer takes `recordedCriteria(record)` and reads no criteria.

The main session's gate on the final tree (AC-6, protocol step 4): `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-177.gate` → exit 0; 3332 tests, 3332 pass, the tools 800 / 800.

## Deviations

1. **The carried IDs travel with a review's criteria.** `RecordedCriteria` holds the optional `carried`, so a review
   spawn's plan, `createJob` and a reviewer's continuation (`recordedCriteria`) carry it with the criteria it belongs
   to, and the record still gets it as its own field `carried` (Change 4). A plan field of its own would have added the
   same value beside the criteria in spawn, continue and creation, and lines past Biome's limit of `validateSpawn`.
2. **A continued reviewer reads its ticket's title.** Change 2 says it "reads no ticket"; it reads no criteria and so
   prints no criteria line and refuses neither `TICKET_NOT_PUBLISHED` nor `ACCEPTANCE_INVALID`, but its label's title
   comes from the published copy through `copiedTitle`, as a review spawn's does (T-24, R-067). That function never
   refuses: a ticket the copy lacks gives the words of its folder's slug.
3. **A scope path without `/` also covers a folder of that name.** The grammar makes `lib/` a folder and `lib` a file;
   `touches` treats `lib` as both, so a scope written without its `/` lets no change under `lib/` carry a `met`.
4. **A previous candidate the repository lacks carries nothing.** `descends` asks `holdsCommit` before `git merge-base
   --is-ancestor`, which exits 128 on an unknown commit and would end the spawn with `GIT_FAILED`.
5. **Carried answers are recorded with or without a verdict.** `endedReview` appends them to `review.answers` in
   every `done` end of a reviewer that carries one, a reply with no verdict included, since the carry-over is a fact of
   the record, not of the reply.
6. **Files beyond the ticket's list.** `src/job/carry-over.ts` (new; Change 3 allows a module beside `criteria.ts`);
   `src/job/rounds.ts` (`ticketJobRecords`, the reads of the rounds, which `ticketRounds` now counts from);
   `src/job/record.ts` → `startOrder` and `src/job/unlanded.ts` (the "newest record" order moved to the record
   module, T-25 (2), now that a second module needs it); `src/job/creation.ts` (a comment).
7. **Tests beyond the ticket's list.** In `test/cli/spawn.test.ts`: the newest review with a verdict is the previous
   one, and a previous candidate the repository lacks (beside one on another branch). In `test/job/finalize.test.ts`:
   a reviewer's own answer to a carried ID is ignored (Decision 4). In `test/cli/continue.test.ts`: the carried IDs
   are copied apart from the other fields, and the continuation's end answers them.

## Unmeasured

- The tokens a re-review saves by asking fewer judgments: M-07 (tokens per landed ticket by class); nothing here runs
  a model.
- A continued reviewer now ends with a verdict, so it counts a round and files its review where it gave none before:
  M-11 (failure kinds and rounds per ticket).

## Open points

1. **The reviewer's prompt still says "answer each criterion the task lists"** (`templates/reviewer.md:20`). The task
   lists a carried ID on a line that says `not asked`, and an answer to it is ignored (Decision 4), so no prompt
   sentence was added (T-09).
2. **A continued reviewer now gets the judgments' deadline steer.** `deadlineSteerText` (`src/runtime/wrapper.ts`)
   asks a reviewer with a candidate and asked judgments to write its verdict; a continued reviewer has its candidate
   now, so it gets that steer too, as its parent did. No test here covers the continuation's steer.
3. **A continuation of a reviewer that already gave a verdict reviews the same candidate again**, counts one more round
   and files one more review. Decision 1 frames the continuation as the resume of a review with no verdict; nothing
   refuses the other case, which the ticket does not ask for. A note of `## Tickets` gives it to R-178, which handles
   the rounds past the limit and the continue after one more round.
4. **The ticket's records are read twice at a review spawn with a scoped judgment**: once by the round count and once
   by the carry-over, each held under the jobs lock.
