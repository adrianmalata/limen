<!-- PL: Specyfikacja zmiany narzędzia kontroli seata (`tools/seat-check.mjs` i jego testu) z D-234 (1) i (3): kontrole
5.14 bloku `coordinator` znajdują job ze steerem koordynatora po linii `steered:` w jego logu (nie po niepustym
`steer/delivered/`, które na seacie bywa puste), a linia 5.11 bloku `reboot` o wake'u ocenia tylko projekt, któremu
przy starcie koordynatora należał się wake, i dla pozostałych mówi, dlaczego go nie ocenia. Forma D-105, bez numeru
R-NNN. Stan: napisany 7.12 przez `limen-rebuild-87`; recenzja w review.md, wynik w outcome.md. -->

# The seat check finds the steered job by its log, and judges the owed wake only where one was owed

## Problem

`plan.md` → `## State` → Next 2: "The `Tools:` commit of D-234 (D-196 (2)), each case failing before it:
`seat-check.mjs` 5.14 finds the steered job by its log's `steered:` line of a coordinator's steer (and reads that job's
session for the `Coordinator correction:`), not by a non-empty `steer/delivered/`; block `reboot`'s line "its newest
coordinator session holds the context message, then the owed wake" judges only a project whose newest job ended while
no coordinator ran, and says so for the others."

D-234 (1), quoted: "5.14, whose `FAIL` is the tool's: it takes the newest job with a non-empty `steer/delivered/`, and
F004's, whose session holds the `Coordinator correction:` it passed on at a0.5.3, is empty now, so it reads a November
job from before the prefix; a `Tools:` commit (D-196 (2)) makes it find the job by its log's `steered:` line."
D-234 (3), quoted: "two `FAIL`s are the tool's (synchronizer and ledger had no job end, so no wake was owed; the same
`Tools:` commit limits the line to a project whose newest job ended while no coordinator ran)".

Facts at `73f051ee`:
1. `adrian-rebuild/tools/seat-check.mjs`, `steerChecks`: the subject of every 5.14 check is
   `allJobs(seat).findLast((each) => entriesOf(seat, join(each.dir, "steer", "delivered")).length > 0)`; the checks are
   "a job's steer/delivered/ holds a claim", "that job's log says "steered: …"", "that job's session holds the
   correction "Coordinator correction: …" in what the model received", the coordinator's `STEER_REVIEWER`, and a LOOK.
2. `hook/steering.ts`, `settle`: every delivered steer, whatever its origin, appends `steered: ${preview(text)}` to the
   job's `log`, where `text` is the envelope's text without the origin's prefix (`ORIGIN_PREFIX`). Two origins exist
   (`src/job/steer-inbox.ts`, `SteerOrigin`): `coordinator` (`limen steer`) and `limen-deadline`, the wrapper's notice
   before the timeout, whose text is `deadlineSteerText(record, minutes)` (`src/runtime/wrapper.ts`, exported):
   `` `${minutes} min left before the timeout: ${ask}` ``. Every job with a timeout gets that notice if it runs long
   enough, a worker as well as a reviewer, so "the newest job whose log says `steered:`" may be a job that only Limen
   steered, whose session holds `Limen notice:`, not `Coordinator correction:`.
3. `adrian-rebuild/tools/seat-check.mjs`, `reboot`: the line "its newest coordinator session holds the context message,
   then the owed wake" runs `perProject` and fails every project whose newest coordinator file (since its registration's
   start, `newestCoordinatorFile`) holds no `limen-wake` entry, "it holds no wake". At a0.6.1's 5.11 (D-234 (3)) only the
   scratch project's job ended while no coordinator ran; synchronizer's and ledger's newest jobs had ended days before,
   their wakes heard by the coordinators then running, so nothing was owed at the restart and both lines failed.
4. What "owed at the start" means in the code: a finished job's completion wake is delivered once, into one session,
   as a slot of `notify/delivered/` of the job's folder (`src/job/wake-delivery.ts`, `claimDelivery`: the claim folder
   is renamed to `notify/delivered/<slot>` once accepted; `completionSlots` keeps the slots of the completion family,
   exported); a job that ends while its coordinator runs is heard then; one that ends while none runs is owed until the
   next coordinator's start delivers it (`completionOwed`, A-033, R-132 Decision 6). The registration's `startedAt`
   (`registeredStart`) is that start.
5. `adrian-rebuild/tools/test-seat-check.mjs`: the passing seat's job `JOB_DONE` (alpha) has a claim in
   `steer/delivered/`, the log line `steered: use the fixture` and `Coordinator correction: use the fixture` in its
   session; both projects' registrations start at `T0`, `JOB_DONE` ends at `T0 + 600_000` (after alpha's start) and
   `JOB_RUNNING` (beta) runs; block `reboot`'s fixture gives every project's newest coordinator session the context
   message, then a wake. The table row that removes `JOB_DONE`'s `steer/` expects three 5.14 failures, and the R-149
   test "5.14: the checks read the newest steered job, so an older steered job's log line does not pass it" keeps
   `JOB_DONE`'s claim while it removes its log line.

Rules: z. 1 (a check that cannot be trusted is no evidence; a `FAIL` that belongs to the tool hides a real one), z. 17
(no green by a rerun), D-196 (2) (seat checks are this tool, read-only, its inputs from what the seat records), D-105 (a
`Tools:` change with its test and a review), D-229 (citations by name, `path, \`subject\``).

## Change

1. `adrian-rebuild/tools/test-seat-check.mjs`, written first, each new case failing on the tool of `73f051ee`:
   a. 5.14, the seat's case: `JOB_DONE`'s `steer/delivered/` is an empty folder (its log line and session unchanged):
      block `coordinator` has no failure.
   b. 5.14, Limen's notice: a job of alpha started after `JOB_DONE`, ended, with a claim in `steer/delivered/`, a log
      line `steered: ` followed by `deadlineSteerText(undefined, 1)` (imported from `src/runtime/wrapper.ts`, so the
      fixture follows the code's words) and `Limen notice: …` in its session: block `coordinator` has no failure (the
      subject stays `JOB_DONE`).
   c. 5.11, a project whose newest job's completion wake was heard before its coordinator's start: no failure, and the
      output holds that project's PASS line that says no wake was owed and why (the exact line, Change 2b).
   d. 5.11, a project whose newest job has not ended: no failure, and its PASS line says so.
   e. 5.11, a project whose newest job ended after its coordinator's start: no failure, and its PASS line says so.
   f. 5.11, a project whose newest job ended before its coordinator's start with no completion delivered, and whose
      newest coordinator session holds no wake: `FAIL 5.11 <project>: its newest coordinator session holds the context
      message, then the owed wake: it holds no wake` (as today, the one failure).
   g. 5.11, the owed wake delivered at this start (a completion slot whose folder's time is after the start): judged as
      in f, and passing with the context message, then the wake.
   The passing seat of block `reboot` becomes the window's case: alpha's `JOB_DONE` ends before alpha's coordinator's
   start with no completion delivered (owed; its session holds the context message, then the wake); beta's newest job
   is ended before beta's start with a completion slot whose folder's time is before that start (heard), and beta's
   newest coordinator session holds the context message and no wake. The table rows and the R-149 test that fact 5
   names follow the new subject: the row that removed `steer/` now removes `JOB_DONE`'s log line and expects the
   finding check and the correction check to fail; the R-149 test keeps its intent (an older steered job's session does
   not pass the checks of the newest one) with the newest one found by its log line.
2. `adrian-rebuild/tools/seat-check.mjs`:
   a. `steerChecks`: the subject is the newest job (by `allJobs`' order) whose `log` holds a line with `steered: ` whose
      text after it is not Limen's notice: not the digits of a minute count followed by the words that
      `deadlineSteerText` puts after them, derived from that function (imported), not written again. A job with no log
      has none. The first check becomes "a job's log says "steered: …" of a coordinator's steer, not Limen's notice
      before the timeout" (its failure names what it looked for); the separate "that job's log says …" check and the
      "steer/delivered/ holds a claim" check go; the correction, `STEER_REVIEWER` and LOOK checks stay, the correction
      check on the new subject.
   b. `reboot`'s wake line, per project: the project's newest job (by `startedAt`) owed a wake at its coordinator's
      start when it has ended, its `finishedAt` is before the registration's `startedAt`, and no completion slot of its
      `notify/delivered/` (`completionSlots`, imported) has a folder time before that start. Such a project is judged
      by today's line and words. For every other project the line is a PASS that says so, with the reason in
      parentheses: `<project>: no wake was owed at its coordinator's start (<reason>)`, where `<reason>` is one of
      "it holds no job", "its newest job <id> has not ended", "its newest job <id> ended at <time>, after the start at
      <time>", "the wake of its newest job <id> was heard at <time>, before the start at <time>". A read that fails
      (no registration, a record that does not read, a job that ended with no `finishedAt`) is a FAIL of the line under
      today's words, naming what failed (z. 1).
   c. Comments cite by name (D-229), and the Polish summary of the file says what 5.14 and the 5.11 wake line read now.
3. `adrian-rebuild/tools/test-seat-check.mjs`'s Polish summary: the R-149 sentence on 5.14 and a sentence on the new
   cases.

## Out of scope

- Why F004's `steer/delivered/` is empty on the seat: nothing in `src/` or `hook/` removes a delivered steer at
  `73f051ee` (`git grep -n '"steer"' -- src hook seat`); the check no longer depends on that folder.
- The other conditions of `completionOwed` (group, migrated, held, landed before its wake): the line asks only whether
  a coordinator heard the newest job before this start; a job held for the subscription limit at the reboot would be
  judged and fail, which is a true finding of the step (no wake reached the restarted coordinator).
- Block `reboot`'s other lines, the 5.0 lines and every other block.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-2: the test file with Change 1 over the tool of `73f051ee` (before Change 2): cases a, b, c, d, e and g fail
  (recorded in `outcome.md` → Fails before, each named), and f passes.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0.
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): the tool stays read-only (no new command outside `READ_ONLY`, no write), and the notice's words come
  from `deadlineSteerText`, not from a second copy.

## Migration

None: a root tool of the seat, run by hand; the next deployment carries it.

## Risk

- A coordinator's steer whose text starts with a minute count and the notice's words would be taken for Limen's notice;
  no seat step writes one.
- The folder time of a delivered slot is the time its last entry was written (`accepted`, written right after the wake
  went in), seconds after the delivery; a wake heard within seconds of a coordinator's start is still after it.

## Rollback

`git revert` of the `Tools:` commit; the seat takes the tool with the next deployment.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183, from D-234 (1) and (3)): "ended while no coordinator ran" is
  read as "owed at this coordinator's start" (fact 4): ended before the registration's start and not heard before it.
  The registration holds only the current start, and Limen records no coordinator's end, so the delivered slot's time
  is the only record of whether a coordinator heard the job when it ended. Rejected: the `finishedAt` alone (it fails
  synchronizer and ledger again, whose jobs ended before the restart but were heard); session entry times (an idle
  coordinator writes none while it waits, so a gap says nothing).
- 2026-12-07 (settled by `limen-rebuild-87` under D-183): a project not judged gets a PASS line that names why, not a
  LOOK (nothing for Adrian to look at) and not silence (the block's count of lines stays the same at every run).
