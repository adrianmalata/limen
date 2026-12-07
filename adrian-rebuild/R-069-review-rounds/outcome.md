<!-- PL: Wynik R-069 (A-015, D-235), z 7.12; bramka sesji głównej zielona po rundzie 2, recenzja PASS w rundach 1 i 2. Limen liczy rundy ticketu z rekordów (recenzja z
werdyktem albo nieudany przebieg checków bez `copiedFrom`, archiwum też, klucz to numer ticketu), limit `maxReviewRounds`
(domyślnie 3, wpis `review-rounds` w rejestrze) odmawia recenzji, naprawy i kontynuacji kodem `ROUNDS_SPENT` (poza
wznowieniem po limicie okna, które bierze rundę rodzica i nie czyta innych rekordów), a rekord joba trzyma `round`,
który pokazują nagłówek wake i `limen show`. Zdanie podręcznika podaje limit jako „3 rounds” ze znacznikiem limitu.
Runda 2 zrobiona: nieczytelny rekord w liczeniu kończy recenzję, naprawę i kontynuację błędem BAD_DATA ze ścieżką
rekordu i krokiem odłożenia folderu; nowe testy padały przed poprawkami z oczekiwanego powodu. -->

# R-069 outcome: review rounds per ticket and their limit

Draft by the implementer. The main session runs the gate, the review and the commit.

## Round 2 (2026-12-07, the fixes of `ticket.md` → Decisions, review round 1)

### Done

- **(a) The quota resume keeps its parent's round and reads no other record (findings 3 and 5).**
  `src/job/continuation.ts`: `continuationRound` returns the parent record's `round` when `quotaAttempt` is set, before
  any read, and calls `requireRoundLeft` through the view only for any other continue; a parent with no `round` (no
  ticket, or a record from before R-069) gives its resume none. `src/job/rounds.ts`: `nextRound`, whose only caller was
  the resume, is gone; `requireRoundLeft`'s comment names the resume that never calls it. Docs: `docs/jobs.md` →
  Review rounds and `docs/commands.md` → Review rounds say the resume records its parent's round and reads no record of
  the ticket's other jobs.
  Tests (`test/cli/continue.test.ts`): the setup of the quota test moved into `limitedJob` and `sweepResume`, which the
  old test and two new ones share; `test/plant.ts` gained `damagedArchive` (a job folder of the archive whose
  `record.json` is no JSON).
- **(c) The manual's sentence states "3 rounds" with `<!-- limit: review-rounds -->` (finding 4).** `templates/manual.md`
  step 6: "(3 rounds unless the project's limits set it)", and the mark at the line's end. T-10's scan
  (`test/templates.test.ts`) read no number there, since "rounds" was no unit of a bound; `UNIT_WORD` now holds
  `rounds?`, so the scan holds the number to the registry's `review-rounds` (value 3, unit rounds), as a new test shows.
  `test/runtime/context-message/owner-facing-coordinator.md` was rewritten with `node --test test/rewrite-references.ts`;
  its diff against HEAD is still the one sentence, now with "3 rounds" (7 bytes more, within the budget).

- **(b) A record the count cannot read ends the spawn or the continue, naming the record and the step that sets it
  aside (finding 3; `ticket.md` → Decisions, "round 2's `BLOCKED`", option 1).** `src/job/rounds.ts`: `ticketRounds`
  reads each record through `countedRecord`, which rethrows a `BAD_DATA` of the reader, live or archived, as
  `BAD_DATA` of the same class (environment, exit 4, T-02), its message the reader's (the record's path and why it does
  not read) followed by `; move the job folder <dir> out of .limen/, then run the command again`, `next` null (T-37);
  any other error goes on unchanged. The count runs in validate, so nothing is written. `docs/jobs.md` → Review rounds
  says that the count reads the job archive too, what a record there or in `.limen/jobs/` that does not read does, and
  that a damaged live record read first by an older check of a review or a continue keeps that check's `BAD_DATA`.
  Tests: `test/cli/spawn.test.ts` (a review of the candidate and a worker spawn naming the ticket, each with a damaged
  archived record, and a worker spawn naming the ticket with a damaged live record, whose round count is its first read
  of the live records) and `test/cli/continue.test.ts` (a continue of a ticket's job with a damaged archived record):
  each exits 4 with `{ class: "environment", code: "BAD_DATA", next: null }`, prints the whole message, and leaves the
  snapshot identical. `test/plant.ts`: `damagedRecord` (any job folder), which `damagedArchive` now uses, and
  `setAsideMessage`, the expected message.

### Fails before (round 2)

With the new tests in the tree and the fixes not yet made:

- `node --test --test-name-pattern="seat sweep's resume" test/cli/continue.test.ts` → exit 1, 2 of 3 fail:
  - "the seat sweep's resume after the subscription limit records its parent's round, whatever rounds the ticket
    counted while it waited": `actual: [ 1, 4 ]`, `expected: [ 1, 1 ]` (the resume took the count plus one, finding 5's
    "Round: 4 of 3").
  - "the seat sweep's resume after the subscription limit continues a job whose project's job archive holds a record
    that does not read": `actual: [ 4, 0 ]`, `expected: [ 0, 1 ]`; the sweep's output: `the sweep did not finish one
    step: …/.limen/jobs/<parent>: …/.limen/archive/2026-11/2026-11-09-review-9a2b3c4d/record.json: expected JSON, got
    "{ not json\n" (BAD_DATA)`.
  - The round-1 test "the seat sweep's resume after the subscription limit continues a job whose ticket used
    maxReviewRounds rounds" passes, as it did.
- `node --test --test-name-pattern="number of rounds" test/templates.test.ts` → exit 1, 1 of 1 fails: "T-10: a number
  of rounds is a number of a bound, which only the mark of the registry's review-rounds covers": `actual: [ [], [
  't.md:1: limit: review-rounds is no number of the line' ], [ 't.md:1: limit: review-rounds is no number of the line'
  ] ]`, expected `[ [ 't.md:1: "3 rounds" has no mark' ], [], [ 't.md:1: "4 rounds" has no mark', 't.md:1: limit:
  review-rounds is no number of the line' ] ]`.
- `node --test --test-name-pattern="BAD_DATA: .*record that does not read" test/cli/spawn.test.ts` → exit 1, 3 of 3
  fail, and `node --test --test-name-pattern="BAD_DATA: continue of a ticket's job" test/cli/continue.test.ts` → exit 1,
  1 of 1 fails, each on the message alone: exit 4, `{ class: 'environment', code: 'BAD_DATA', next: null }` and the
  snapshot already held, and the third value is `false` for `true`. The message printed was the reader's alone, such as
  `…/.limen/archive/2026-11/2026-11-09-review-9a2b3c4d/record.json: expected JSON, got "{ not json\n"` (the review, the
  worker spawn and the continue) and `…/.limen/jobs/2026-11-09-done-9a2b3c4d/record.json: expected JSON, got "{ not
  json\n"` (the worker spawn with the live record), with no step.

### Proof (round 2)

All from the repository root; the full gate is the main session's (D-161 (a)). The first four rows ran on the tree with
(a) and (c), before (b); (b) changes only `ticketRounds` of `src/job/rounds.ts`, the docs and the CLI tests, and the
rows after them ran on the final tree.

| Command | Exit | Tests |
|---|---|---|
| `node --test --test-name-pattern="seat sweep's resume\|ROUNDS_SPENT\|round" test/cli/continue.test.ts` | 0 | 5 / 5 pass |
| `node --test test/rewrite-references.ts` (rewrites the reference; runs `test/runtime/context-message.test.ts` and all of `test/cli/continue.test.ts`) | 0 | 101 / 101 pass |
| `node --test test/job/rounds.test.ts test/templates.test.ts test/runtime/context-message.test.ts test/references.test.ts test/structure.test.ts test/limit-registry.test.ts` | 0 | 168 / 168 pass |
| `node --test test/runtime/resuming.test.ts test/job/continuation.test.ts test/job/group-rounds.test.ts test/cli/sweep.test.ts` | 0 | 87 / 87 pass |
| `node --test test/cli/spawn.test.ts test/cli/continue.test.ts` (AC-2, AC-3), final tree | 0 | 132 / 132 pass |
| `node --test test/job/rounds.test.ts test/job/wake-text.test.ts test/limit-registry.test.ts test/templates.test.ts test/references.test.ts test/structure.test.ts test/registry.test.ts test/job/record.test.ts` (AC-1, AC-4, AC-5, the scans), final tree | 0 | 240 / 240 pass |
| `npx tsc --noEmit`, final tree | 0 | — |
| `npx biome check --error-on-warnings` on the AC-9 files and `test/plant.ts`, `test/templates.test.ts`, final tree | 0 | 14 files |
| `node adrian-rebuild/tools/check.mjs`, final tree | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild`, final tree | 0 | 44 files |

### Open points (round 2)

1. A review or a continue that meets a damaged live record reads it first in an older check, the reviewed job's lookup
   (`newestOnBranch`, R-064) or the jobs on the parent's worktree (`worktreeJobs`, D-097), before the round count; that
   check's `BAD_DATA` names the record's path and no step, as before R-069. A step for every damaged record, and a safe
   one for a live job, whose worktree the daily prune could then take for no job's, is the record reader's
   (`src/job/record.ts`), outside R-069 (`ticket.md` → Decisions, "round 2's `BLOCKED`").
2. The wake's count (`ticketRoundsSync`) is unchanged: it reads through the hook's damage guard, which the round line
   of the completion wake relies on (round 1, Deviation 3).

## Round 1

The sections below, from `## Done` to `## Open points`, are the first round's, as its review read them; round 2 changed
Open point 1 (the quota resume now keeps its parent's round) and the manual's sentence of Done item 5 ("3 rounds", with
its mark).

## Done

1. **`src/job/rounds.ts` (new, Change 2): the one module of A-015's count (T-25 (1)).** Its head comment says what
   counts and why (A-015 L2, T-05 (5), R-159's `copiedFrom`) and that the count reads only records.
   - `ticketNumberOf(path)`: the number of a record's ticket path, from its folder's name (`TICKET_FOLDER_NAME`), so a
     ticket keeps one key in every lane (Decision (1)).
   - `recordRounds(record)`: 1 for a reviewer whose `review.verdict` is `PASS` or `FAIL`; for a writing role
     (`jobRole(...).readOnly === false`) 1 per `criteriaRuns` entry with outcome `failed` and no `copiedFrom`; 0
     otherwise (no verdict, a run `passed`, `pending` or `not run`, an end on a limit, a timeout, a stall or an error,
     a question).
   - `ticketRounds(root, ticket, reader)`: the sum over every record of `.limen/jobs/` and of the job archive
     (`archivedJobs`, a folder of an older Limen left out) whose ticket path names that number. It reads through the
     caller's view, so spawn and continue hold the answer (T-38 (2)). `ticketRoundsSync(root, ticket, read)` is the same
     count for the wake's header, which cannot wait and reads through the hook's damage guard.
   - `roundLimit(root)`: `maxReviewRounds` of the published limits file (`limitCount`), else the registry's 3.
   - `requireRoundLeft(root, ticket, reader)`: returns the round the new job takes, the count plus one (Decision (2)),
     or throws `ROUNDS_SPENT` (class `refused`, exit 1) when the count is at the limit. The message names the ticket,
     the count, the limit and the limits file, says what counts and that Limen starts no further review, repair or
     continue, and tells the coordinator to tell the owner what remains and what it cost. Its `next` is a ready
     `limen ask --kind request` (`ownerRequest`): the owner raises `maxReviewRounds` or drops the ticket (T-21 (1),
     T-37; see Deviation 1). `nextRound(root, ticket, reader)` gives the count plus one with no limit, for the quota
     resume.
2. **`src/limit-registry.ts`, `src/project/limits.ts` (Change 3).** The entry `review-rounds` (value 3, a new unit
   `rounds`, enforced at `src/job/rounds.ts` `requireRoundLeft`, source A-015, owner key `maxReviewRounds`, test
   `test/cli/spawn.test.ts` "ROUNDS_SPENT: a review of a candidate whose ticket used maxReviewRounds rounds exits 1");
   the owner key `maxReviewRounds`, an integer of at least 1, in `LIMITS` and in the `Count` keys that `limitCount`
   reads. `limen init` writes no round limit (plan.md → Deployment, item 9 of init).
3. **Spawn and continue (Change 4).**
   - `src/job/spawning.ts`: `spawnRound` runs right after the criteria are read, for a review (role `reviewer`, with
     `--review` or `--role reviewer`) or a worker whose criteria name a ticket. It holds `requireRoundLeft` through the
     view, so `ROUNDS_SPENT` comes before any write, and a round another job counts between validate and apply ends
     the spawn in `STATE_CHANGED`. Apply records `round`. A worker's refusal comes before `UNLANDED_WORK`.
   - `src/job/continuation.ts`: `continuationRound` runs right after the parent's criteria are read again: for a
     parent with a ticket it holds `requireRoundLeft`, and for the seat sweep's quota resume (`quotaAttempt`)
     `nextRound`, which never refuses (L2, AC-10). Apply records `round`.
   - `src/job/record.ts`: the optional field `round` (an integer of at least 1), validated in `recordOf`, written once
     by the creation (`createRecord`'s facts, left out of `Fields`), absent from a record written before (D-079). Also
     `archivedJobsSync`, beside `archivedJobs`, on a shared `jobFolderNamesSync`, which `jobFoldersSync` now uses too.
   - `src/job/creation.ts`: `NewJob.round`, passed into the first record.
   - `src/registry.ts`: `spawn` and `continue` declare `ROUNDS_SPENT` (T-28 (1)).
4. **The wake and `limen show` (Change 5).**
   - `src/job/wake-text.ts`: `roundLine` adds `Round: <n> of <limit>` after the role line of a completion wake for a
     record that holds a ticket and a `round`, and `, the last: Limen starts no further review, repair or continue of
     <FNNN>` once the ticket's count (`ticketRoundsSync`, through the wake's reads, so the hook's damage guard holds)
     has reached the limit (Decision (3)). The project root is the job folder's `<root>/.limen/jobs/<id>`. The
     advisory wake of a running job names no round (Deviation 3).
   - `src/job/listing.ts`, `src/job/view.ts`: `limen show <id>` prints `round <n>` after the candidate line, in the
     detail alone, through a pipe and in a terminal.
5. **`templates/manual.md` (Change 6).** In "Default loop" step 6 the three sentences of fact 7 gave way to one: "Limen
   counts the ticket's rounds, each review with a verdict and each failed run of its checks, and refuses a review, a
   repair or a continue past `maxReviewRounds` (3 unless the project's limits set it); when it refuses, tell the owner
   what remains and what it cost." The source comment lost `removed by R-069 (A-015)` and gained `A-015` as a source,
   as R-068 did with its mark. `test/runtime/context-message/owner-facing-coordinator.md` was rewritten with
   `node --test test/rewrite-references.ts`; its diff is that one sentence.
6. **`docs/` (Change 7).** `docs/setup.md`: the Limits file section names `maxReviewRounds`, and the registry table
   has the generated row `review-rounds`. `docs/jobs.md`: the wake's header names the round line; the job record names
   `round`; Reviews gains a "Review rounds" paragraph; the Limits list names `maxReviewRounds` and its default.
   `docs/commands.md`: a "Review rounds" paragraph beside "Open decisions" names `ROUNDS_SPENT` and its `next`.
7. **Tests (Change 1).**
   - `test/job/rounds.test.ts` (new): the count over live and archived records in any lane (4); the records that count
     none, with another ticket's records counting for that ticket alone; the limit from `maxReviewRounds`, 3 when the
     file sets none or there is no file; `requireRoundLeft` gives round 1, then 2 after one FAIL.
   - `test/cli/spawn.test.ts`: `ROUNDS_SPENT` for a review of the candidate and for a worker spawn naming the ticket,
     each with the snapshot unchanged and the exact `next`; a first worker records round 1 and a review after one
     counted round records round 2; the spawn with no ticket also checks that `round` is absent.
   - `test/cli/continue.test.ts`: `ROUNDS_SPENT` for `limen continue`, snapshot unchanged; the seat sweep's quota
     resume of the same kind of job continues (one child, `quotaAttempt` 1, ends done); a continuation records round 2
     after one counted round.
   - `test/job/wake-text.test.ts`: goldens `Round: 2 of 3` and `Round: 3 of 3, the last: Limen starts no further review,
     repair or continue of F012`, on a project with a published copy; a record with a ticket and no round has no round
     line; the advisory wake of a job with a ticket and a round names none and reads no record.
   - `test/limit-registry.test.ts`: the entry `review-rounds`.
   - Also: `test/cli/show.test.ts` (the `round 2` line), `test/project/limits.test.ts` (`maxReviewRounds` read and its
     invalid values ignored), and `test/plant.ts` (`spentRounds`, which writes FAIL reviews of a ticket into the job
     archive, and `roundsRequest`, the expected `next`).

## Fails before

Before any change to `src/`, with the new tests in the working tree:

- `node --test test/job/rounds.test.ts` → exit 1: `ERR_MODULE_NOT_FOUND` for `src/job/rounds.ts`.
- `node --test test/job/wake-text.test.ts` → exit 1, 2 of its tests fail: the record validator refuses the new field
  (`round: expected one of the fields version, id, …, review, question or criteriaRuns, got 2`).
- `node --test test/limit-registry.test.ts` → exit 1, 1 of 9 fails: no entry `review-rounds`.
- `node --test --test-name-pattern="ROUNDS_SPENT|round|records no ticket" test/cli/spawn.test.ts` → exit 1, 3 of 5
  fail: both `ROUNDS_SPENT` spawns start a job (`actual: [ 0, { class: 'ok', code: null, … } …]`, expected `[ 1, {
  class: 'refused', code: 'ROUNDS_SPENT', next: "limen ask --kind request --need 'maxReviewRounds above 3 in
  .agents/limen/limits.json, so that F002 gets another review round' …" } …]`), and the round test reads
  `[ undefined, undefined ]` for `[ 1, 2 ]`.
- `node --test --test-name-pattern="ROUNDS_SPENT|round|subscription limit continues" test/cli/continue.test.ts` → exit
  1, 2 of 3 fail: the continue starts a job (`[ 0, { class: 'ok' … } …]`), and the continuation's round is
  `undefined`, not 2. The quota resume test passes at `HEAD`, as it should: it guards the resume that stays (AC-10).

The main session's run on the tree after round 2 (AC-7): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-069.fails test/job/rounds.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts
test/job/wake-text.test.ts test/templates.test.ts` → exit 0, "… fail at HEAD (exit 1)"; at `HEAD` 41 tests ran, 35
passed, 6 failed: `test/job/rounds.test.ts` at its import (`src/job/rounds.ts` is new); `test/cli/spawn.test.ts` and
`test/cli/continue.test.ts` at their import, since `HEAD`'s `test/plant.ts` has none of the new helpers (two "does not
provide an export named" lines; the pattern runs above and in round 2 show each of their tests failing on the
mechanism); the two wake goldens ("names its round of the project's round limit", "says that Limen starts no further
job of the ticket"); and the T-10 scan of a number of rounds.

## Proof

All commands ran from the repository root on the final tree. The implementer did not run the full gate (D-161 (a)).
The main session ran it (AC-8): after round 1, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-069.gate` → exit 0 (3193/3193, tools 800/800); after round 2 → exit 0 (3200/3200,
tools 800/800). Review: PASS in round 1 and in round 2 (`review.md`).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/rounds.test.ts test/job/wake-text.test.ts test/limit-registry.test.ts test/project/limits.test.ts test/templates.test.ts test/job/record.test.ts test/job/view.test.ts test/job/listing.test.ts test/job/creation.test.ts test/runtime/context-message.test.ts test/registry.test.ts` (AC-1, AC-4, AC-5, AC-6, the T-28 declarations), on the final tree | 0 | 235 / 235 pass |
| `node --test test/hook/wake.test.ts test/job/wake-text.test.ts test/references.test.ts test/structure.test.ts` (the wake hook, the comment identifiers, the scans), on the final tree | 0 | 166 / 166 pass |
| `node --test test/cli/spawn.test.ts` (AC-2) | 0 | 81 / 81 pass |
| `node --test test/rewrite-references.ts` (rewrites the reference; runs the context-message and continue tests) | 0 | 99 / 99 pass |
| `node --test test/cli/continue.test.ts test/cli/show.test.ts test/s3-finish-wake.test.ts` (AC-3, the `round` line of `limen show`, the limits field list in a job's log) | 0 | 74 / 74 pass |
| `node --test test/hook/wake.test.ts test/cli/sweep.test.ts test/runtime/resuming.test.ts test/s8-groups.test.ts test/job/group-rounds.test.ts test/job/spawning.test.ts test/job/continuation.test.ts` (the quota resume, the group round driver's continue, in-process spawn and continue) | 0 | 157 / 157 pass |

The CLI files and the second batch ran before Deviation 3, which changes only `advisoryWake` and `header` of
`src/job/wake-text.ts`; the wake's own tests and the hook's ran again after it (the second row).
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on the AC-9 files and every other changed `src/` and `test/` file | 0 | 20 files |
| `node adrian-rebuild/tools/check.mjs` (AC-9) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

AC-10 (judgment), the evidence:
- The count reads only `record.json` through the record's validator (`recordRounds` reads `role`, `review.verdict` and
  `criteriaRuns`), never a result or a transcript.
- A refusal changes no record: `requireRoundLeft` runs in validate, through the view, which has no write method
  (T-38 (1)); the three `ROUNDS_SPENT` tests compare the shared snapshot before and after.
- A quota resume is never refused: `continuationRound` takes `nextRound`, which has no limit, whenever `quotaAttempt`
  is set, and the sweep test shows the resume at the limit.
- The manual no longer states the round rule as prose for the model to keep; its sentence says what code does and what
  the coordinator does on the refusal.

Unmeasured: whether review loops on the seat now stop at the limit, and the rounds per ticket before and after, M-11
(`limen stats` counting rounds is R-138, out of scope). The coordinator's context message grew by 17 bytes, about 4
≈tokens (9,552 ≈tokens with every module on, budget 11,832; M-13).

## Deviations

1. **`next` of `ROUNDS_SPENT` is a ready `limen ask --kind request`, not prose.** The ticket says the `next` tells the
   coordinator "to tell the owner what remains and what it cost". T-37 lets `next` be only a Limen command or null,
   and T-21 (1) asks for a ready request when the step is an owner-file change; until R-178 the owner's step is a higher
   `maxReviewRounds` through `land-owner` or a dropped ticket (the ticket's Risk). So the message says to tell the owner
   what remains and what it cost, and `next` is the request for that step.
2. **Files beyond the list of Change**, each needed by the change: `src/job/creation.ts` (carries `round` into the
   first record), `src/job/view.ts` (the terminal view of `limen show`), `src/registry.ts` (T-28 declarations),
   `docs/commands.md` (the refusal, beside `MAX_OPEN_DECISIONS`), `test/plant.ts` (the shared fixtures),
   `test/cli/show.test.ts` (the `round` line), `test/project/limits.test.ts` (the new key, and the list of expected
   fields in an ignored entry's message, which now names `maxReviewRounds`), `test/s3-finish-wake.test.ts` (the same
   message in a job's log), and the context message reference of the coordinator.
3. **The advisory wake names no round.** Change 5 puts the line in the header, which the completion wake and the
   advisory wake share. The advisory wake is built from the one record the hook's tick read through its damage guard
   and reads no record of its own (T-01; the test "advisoryWake is the header of the record its caller read"). A
   round's count reads every record of the ticket, the job's own among them, so in the advisory wake it would read a
   damaged record directly and throw out of the tick. So `header` takes the round line as an argument: the completion
   wake passes `roundLine`, the advisory wake none. A new test shows an advisory wake of a job with a ticket, a round
   and a damaged `record.json` with no round line and no throw. The coordinator learns that the rounds are spent from
   the completion wake, which is the wake Decision (3) names.
4. **`validateSpawn`'s `options` literal is one line now**, so the function stays at 70 lines (Biome's limit) with
   the round's two lines; no behaviour changed.

## Open points

1. A quota resume records the count plus one, as Decision (2) says for every continue. If another job of the ticket
   counted a round while the stopped job waited, so that the count reached the limit, the resume records the limit
   plus one and its wake reads `Round: 4 of 3, the last: …`. Recording the parent's round for a quota resume would
   avoid it; it is rare (a review of the stopped job refuses, since it has no passed run), and Decision (2) does not
   make the exception, so I left it.
2. A group team's continuation into its next group round is a continue of a job with a ticket, so it takes a round and
   refuses at the limit; the round driver writes the refusal into the round's result file (`startRound`), as for any
   failed start. A team's first spawn (role `coordinator`) takes no round, as the ticket names reviews and workers
   only.
3. When a review's candidate run failed and the count already is at the limit, the review refuses `CRITERIA_FAILED`
   first (its criteria come before its round), and that `next` (`limen continue`) then refuses `ROUNDS_SPENT`.
