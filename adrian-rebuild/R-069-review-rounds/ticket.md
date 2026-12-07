<!-- PL: Ticket R-069 (A-015, high; D-235): pętla recenzji i naprawy nie ma warunku wyjścia w kodzie, tylko zdanie w
podręczniku koordynatora („nie zaczynaj trzeciej rundy”). Zmiana: Limen liczy rundy ticketu z rekordów (recenzja z
werdyktem albo nieudany przebieg checków, archiwum też), limit `maxReviewRounds` (domyślnie 3) w `limits.json`,
odmowa recenzji, naprawy i kontynuacji ponad limit (poza wznowieniem po limicie okna), runda joba w rekordzie, w
nagłówku wake i w `limen show`, a zdanie podręcznika zastąpione opisem tej reguły. Eskalacja to R-178, a kandydat
ponownej recenzji R-177. Stan: aktywny od 7.12, tryb delegated. -->

# R-069 Review rounds per ticket and their limit

## Problem

A-015 (high), its Decision, quoted from `audit.md`: "L1: a review-round limit per ticket in `limits.json`, default 3.
L2: rounds are counted per ticket across jobs and continuations; a new ticket starts at zero. A round is a review with
a verdict **or** a failed run of Limen's checks (A-031); failures without a result (limit, timeout, stall, error) do
not count. L3: when exhausted, spawn of review and repair for the ticket refuses, Limen wakes the coordinator and rings
me. … `limen escalate` … Resolutions through the owner channel: +1 round or `abandon` … No 'land despite FAIL'." Its
Evidence: the loop's only exit is prose, "Do not start a third round" (`templates/manual.md` at HEAD, the "Default
loop" step 6), with "no round counter, verdict file or limit anywhere in `src/` or `hook/`". T-05 (5): "A question uses
no round (A-015)." T-24: the label carries "the round from the A-015 counter" (R-067 reads it). D-235 split R-069:
this ticket counts and limits; R-177 carries a re-review's candidate; R-178 adds `limen escalate`, the bell and the
owner's resolution.

Facts at `6a323c22` (the code as at `b29ca010`, read in `adrian-rebuild/evidence/inventories/R-069.md`):
1. A review: `limen spawn --review --branch <b>` (`src/job/spawning.ts`, the reviewer role and `candidate`); its
   criteria come from `reviewCriteria` (`src/job/criteria.ts`), which refuses until the run at the candidate passed
   (`requirePassedRun`: `CRITERIA_FAILED` with `next` naming `limen continue`). A repair is a worker spawn on the
   candidate's branch or `limen continue` (`src/job/continuation.ts`).
2. A review's verdict: `review?: Review` in the record (`src/job/record.ts`), `{ verdict, sha, reason, answers,
   findings }`, written at the done transition (`src/job/finalize.ts`); a run of the checks: `criteriaRuns` with
   outcomes `pending | passed | failed | not run`, and `copiedFrom` on a run a continuation copied from its parent at
   the same tip (`src/job/criteria-runs.ts`), so that a failed run is not counted twice (R-159 outcome).
3. No record counts rounds. `record.ticket` is a path under `spec/` that changes lane when the ticket moves, so the key
   of a ticket is its number (`src/spec/ticket-number.ts`, `TICKET_FOLDER_NAME`). Retire moves records to the archive
   (`archivedJobs`, `src/job/record.ts`).
4. The sweep's quota resume continues a job through the same function with `quotaAttempt` (`src/runtime/resuming.ts`);
   a quota end is a failure without a result (L2).
5. The wake's header (`completionWake`, `header` in `src/job/wake-text.ts`) prints Role, Verdict, the newest run,
   Question, Failure, Stop, Commits, Steers and Result, no round; goldens inline in `test/job/wake-text.test.ts`. `limen
   show` prints the record (`src/job/listing.ts`).
6. Limits: `src/limit-registry.ts` (the pattern of `"open-decisions"`: value, unit, `enforcedAt`, `ownerKey`, test) and
   the owner keys in `src/project/limits.ts` (`LIMITS`, read with `limitCount`); `limen init` writes no round limit
   (`plan.md` → Deployment, item 9 of init).
7. `templates/manual.md`, "Default loop": its source comment holds `removed by R-069 (A-015)`, and step 6 ends "Each
   round is a fresh spend: one repair and one re-review settle an ordinary ticket. A second FAIL on the same slice ends
   the loop even when every finding is labelled proven; the reply names what remains and what it cost. Do not start a
   third round."

Rules: z. 1 (a loop's exit in code, a hard limit that escalates), z. 34, z. 14, T-24, T-25 (1) (one module counts
rounds), T-09 (the manual's budget).

## Change

1. Tests first, failing at `6a323c22`:
   - `test/job/rounds.test.ts` (new): a ticket's count over live and archived records of its number, in any lane:
     a reviewer record with a verdict (`PASS` or `FAIL`) counts one; a failed run without `copiedFrom` on a writing job
     counts one; a reviewer with no verdict, a run `passed`, `pending` or `not run`, a copied failed run, a job that
     ended on a limit, a timeout, a stall or an error with no verdict and no failed run, a question, and a record of
     another ticket count none.
   - `test/cli/spawn.test.ts`: with the ticket's count at `maxReviewRounds`, `limen spawn --review` on its candidate
     and a worker spawn naming the ticket exit 1 with `ROUNDS_SPENT`, and the project's records are unchanged; below
     it, each spawn records `round` (the count at the spawn plus one); a first worker records round 1.
   - `test/cli/continue.test.ts`: `limen continue` of the ticket's job at the limit exits 1 with `ROUNDS_SPENT`, records
     unchanged; a quota resume (`quotaAttempt`) of the same job continues; a continuation records its `round`.
   - `test/job/wake-text.test.ts`: goldens of a wake whose job has a ticket, `Round: 2 of 3`, and at the limit `Round: 3
     of 3, the last: Limen starts no further review, repair or continue of F012`; a job without a ticket or a `round`
     prints no round line.
   - `test/limit-registry.test.ts` (or the registry's own test of entries): the entry `review-rounds`.
2. `src/job/rounds.ts` (new): the one module of A-015's count (T-25 (1)): `ticketRounds(root, ticket)` from the live
   and archived records whose ticket path names that number, by fact 2's rule; `requireRoundLeft(root, ticket)`, which
   throws `ROUNDS_SPENT` (class `refusal`, exit 1) when the count is at the limit, its message naming the ticket, the
   count and the limit, its `next` saying to tell the owner what remains and what it cost (R-178 replaces it with
   `limen escalate`). Its head comment says what counts and why (A-015 L2, T-05 (5)).
3. `src/limit-registry.ts`: the entry `review-rounds` (value 3, unit rounds, `enforcedAt` `src/job/rounds.ts`
   `requireRoundLeft`, source A-015, `ownerKey: "maxReviewRounds"`, its test); `src/project/limits.ts`: the key
   `maxReviewRounds` (an integer of at least 1).
4. `src/job/spawning.ts`: a review and a worker spawn that name a ticket call `requireRoundLeft` before they create the
   job, and record `round`; `src/job/continuation.ts`: a continue of a job with a ticket calls it, unless the continue is
   a quota resume, and records `round`; `src/job/record.ts`: the optional field `round` (a whole number of at least 1),
   which a record written before lacks (R-021's rule of optional fields).
5. `src/job/wake-text.ts`: the header's line `Round: <n> of <limit>` for a job whose record has a ticket and a `round`,
   with ", the last: Limen starts no further review, repair or continue of <FNNN>" when the ticket's count has reached
   the limit; `src/job/listing.ts`: `limen show` prints the round.
6. `templates/manual.md`, "Default loop" step 6: the three sentences of fact 7 give way to one that says what code now
   does: Limen counts the ticket's rounds, each review with a verdict and each failed run of the checks, and refuses a
   review, a repair or a continue past `maxReviewRounds` (3 unless the project's limits set it); then the reply tells the
   owner what remains and what it cost. The source comment's `removed by R-069 (A-015)` mark goes as the marks of
   earlier tickets went; the context message stays within its budget (T-09).
7. `docs/`: the page that lists the limits of `limits.json` names `maxReviewRounds`, and the page of a job's wake names
   the round line.

## Out of scope

- `limen escalate`, the question of kind `escalation`, the bell at the limit and the owner's one more round and
  `abandon`: R-178 (D-235).
- A continued reviewer's candidate and criteria, and the carry-over of a `met`: R-177 (D-235).
- The label's round (R-067), land's round condition (R-071), rounds in `limen stats` and as a signal (R-138, D-193, M-11),
  and outcome.md's `Rounds:` line (`src/spec/ticket-outcome.ts`, with the `Checks:` and `Verdict:` lines that are not
  there either).

## Acceptance

- AC-1: `node --test test/job/rounds.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts` → exit 0.
- AC-3: `node --test test/cli/continue.test.ts` → exit 0.
- AC-4: `node --test test/job/wake-text.test.ts` → exit 0.
- AC-5: `node --test test/limit-registry.test.ts` → exit 0.
- AC-6: `node --test test/runtime/context-message.test.ts` → exit 0.
- AC-7: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-069.fails
  test/job/rounds.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/job/wake-text.test.ts` → exit 0; its run
  in `outcome.md` → `## Fails before`.
- AC-8: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-069.gate` → exit 0.
- AC-9: `npx biome check --error-on-warnings src/job/rounds.ts src/job/spawning.ts src/job/continuation.ts
  src/job/record.ts src/job/wake-text.ts src/job/listing.ts src/limit-registry.ts src/project/limits.ts
  test/job/rounds.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/job/wake-text.test.ts` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-10 (judgment): the count reads only records, no model's text; a refusal changes no record; a quota resume is never
  refused; the manual no longer states the round rule as prose for the model to keep.

## Migration

None: `round` and `maxReviewRounds` are optional, with the default 3; a project's records written before count by their
verdicts and runs, which they hold.

## Risk

- A ticket at its limit after this ships: its next review, repair or continue is refused, and the coordinator tells the
  owner; until R-178 the owner raises the project's `maxReviewRounds` through the owner channel's `land-owner`, or drops
  the ticket.
- A review the coordinator ran by hand outside Limen counts nothing; only records count, as A-015 asks.

## Rollback

`git revert $(git log --format=%H --grep='^R-069:' adrian-rebuild)`.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-88` under D-183, how a decided fix is built; the inventory's points 1–3):
  (1) the key of a ticket is its number, since its path changes lane; (2) each job's round is stored in its record at
  the spawn or the continue, the count then plus one, so the label (R-067) and the wake read data (T-24); a first worker
  is round 1, a review after it round 1, a repair after one counted round round 2 (T-24's "repair r2, review r2");
  (3) at the limit the wake of the job that spent the last round says so in its header, which is how Limen wakes the
  coordinator (L3); the bell rings with the escalation's question in R-178, so the refusal's `next` says to tell the
  owner until R-178 names `limen escalate`.
- 2026-12-07 (review round 1, findings to fix in round 2, `review.md`; the main session's reading of the findings):
  (a) a quota resume (`quotaAttempt`) records its parent's `round` and reads no other record, so neither a round that
  another job counted while it waited nor an unreadable archived record changes or stops it (findings 3 and 5); a test
  of each; (b) a review, a worker spawn and a continue that meet a record they cannot read, live or archived, refuse
  with an error that names that record's path and the step to set it aside, and change nothing; when the record
  reader's own error already does so, a test shows it through a spawn of a ticket's job; `docs/jobs.md` says that the
  count reads the job archive too (finding 3); (c) `templates/manual.md`'s sentence states the limit as "3 rounds" with
  the mark `<!-- limit: review-rounds -->`, so T-10's scan of bound numbers covers it, the context message within its
  budget (finding 4).
- 2026-12-07 (round 2's `BLOCKED`, settled by `limen-rebuild-88` under D-183, how a decided fix is built): (b) is met
  in the count alone (`src/job/rounds.ts`): `ticketRounds` rethrows a `BAD_DATA` it meets on a record, live or
  archived, as `BAD_DATA` of the same class (environment, exit 4, T-02: a damaged file), its message adding the step
  "move the job folder <dir> out of .limen/, then run the command again", `next` null (T-37: the step is no Limen
  command), nothing written; tests of a review, a worker spawn and a continue meeting a damaged archived record and of a
  worker spawn meeting a damaged live one. A damaged live record that an older check of review or continue reads first
  (`newestOnBranch`, `worktreeJobs`) keeps that check's message, as before R-069: a step for every damaged record, and
  a safe one for a live job, is the record reader's, outside R-069 (`outcome.md` → Open points). "Refuse" in (b) means
  "ends before any write", not exit 1.
