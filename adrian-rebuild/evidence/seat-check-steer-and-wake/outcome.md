<!-- PL: Wynik zmiany narzędzia kontroli seata z D-234 (1) i (3), forma D-105 bez numeru R-NNN. Kontrole 5.14 bloku
`coordinator` znajdują job ze steerem koordynatora po linii `steered:` w jego logu (słowa powiadomienia Limena przed
timeoutem biorą z deadlineSteerText), a linia 5.11 bloku `reboot` o wake'u ocenia tylko projekt, któremu start
koordynatora był winien wake, i dla pozostałych daje PASS z powodem. Zawiera przebieg testów sprzed zmiany (przypadki
a, b, c, d, e i g padają, f przechodzi), dowody, odstępstwa i punkty otwarte. Stan: zamknięty 7.12 przez `limen-rebuild-87`: bramka
zielona, recenzja PASS w rundzie 1 (review.md), dwie uwagi recenzji jako punkty otwarte 1 i 5. -->

# Outcome: the seat check finds the steered job by its log, and judges the owed wake only where one was owed

## Done

1. `adrian-rebuild/tools/test-seat-check.mjs`, written first (Change 1). It imports `deadlineSteerText` from
   `src/runtime/wrapper.ts`, so the notice in the fixtures is the code's own text (`NOTICE`, one minute left).
   - a. "5.14: a steered job whose steer/delivered/ is an empty folder passes, found by its log line": `JOB_DONE`'s
     `steer/delivered/` is an empty folder; its log line and session are unchanged; block `coordinator` has no failure.
   - b. "5.14: a newer job that only Limen's notice steered leaves the coordinator's steered job the subject":
     `JOB_NOTICE` of alpha starts after `JOB_DONE` and ends with it, with a claim in `steer/delivered/`, the log line
     `steered: ${NOTICE}` and `Limen notice: ${NOTICE}` in its session; block `coordinator` has no failure. It also has
     a `tmp/` cache folder and `JOB_DONE`'s end time, because as the newest ended job it is what 5.8, 5.10 and 5.12 read.
   - c. "5.11: a project whose newest job's wake was heard before its coordinator's start passes, saying so": on the
     new passing seat, no failure, and the output holds `PASS 5.11 beta: no wake was owed at its coordinator's start
     (the wake of its newest job 2026-12-03-add-e5f6a7b8 was heard at 2026-12-03T06:10:10.000Z, before the start at
     2026-12-03T08:00:00.000Z)`.
   - d. "5.11: a project whose newest job has not ended passes, saying so": beta's newest job runs; the PASS line says
     `its newest job 2026-12-03-add-e5f6a7b8 has not ended`.
   - e. "5.11: a project whose newest job ended after its coordinator's start passes, saying so": beta's newest job
     ended at T0 + 11 min; the PASS line says `its newest job … ended at 2026-12-03T08:11:00.000Z, after the start at
     2026-12-03T08:00:00.000Z`.
   - f. "5.11: a project owed a wake whose newest coordinator session holds none fails, the one failure": alpha's newest
     session holds the context message and no wake; the one failure is `FAIL 5.11 alpha: its newest coordinator session
     holds the context message, then the owed wake: it holds no wake`. Beta's session holds a wake here, so beta passes
     whether its line is judged or not, and the case asserts the same line before and after the change.
   - g. "5.11: an owed wake delivered at this start is judged, and passes after the context message": `JOB_DONE` gets a
     completion slot whose folder time is 5 s after the start; no failure, and the output holds the judged
     `PASS 5.11 alpha: its newest coordinator session holds the context message, then the owed wake`.
   - The passing seat of block `reboot` is the window's case (`rebootJobs`): alpha's `JOB_DONE` ends at T0 − 50 min,
     before alpha's start at T0, with no `notify/`; alpha's newest session holds the context message, then the wake.
     Beta's newest job (`JOB_RUNNING`'s folder) is `done`, ended at T0 − 110 min, with the completion slot
     `notify/delivered/beta-session-0` at T0 − 109 min 50 s; beta's newest session holds the context message and no
     wake.
   - The table: the row that removed `JOB_DONE`'s `steer/` now sets its log to `started\n` and expects the finding check
     and the correction check to fail.
   - The R-149 test is now "5.14: the checks read the newest steered job, so an older steered job's correction does not
     pass it": `JOB_DONE` keeps its log line, so it is the newest steered job; its session loses the correction, which
     `JOB_OLDER`'s holds; the one failure is the correction check.
2. `adrian-rebuild/tools/seat-check.mjs` (Change 2).
   - a. `steerChecks`: the subject is the newest job by `allJobs`' order whose log has a line with `steered: ` whose
     text after it is not Limen's notice (`coordinatorSteered`, `limenNotice`). A job with no log has none
     (`optionalText`); a log that is a link or a folder throws, so the checks fail naming it. Limen's notice is a minute
     count followed by `NOTICE_WORDS`, ` min left before the timeout: `. `NOTICE_WORDS` is the start that
     `deadlineSteerText(undefined, 1)` (a worker's) and `deadlineSteerText({ role: "reviewer" }, 1)` share, with the
     count cut off (`sharedStart`); the ask after those words differs by role, so the shared start is the part every
     notice has. The first check is now `a job's log says "steered: …" of a coordinator's steer, not Limen's notice
     before the timeout`; its failure is `no job's log has a line "steered: …" whose text is not Limen's notice
     "<minutes> min left before the timeout: …"`. The claim check and the separate log check are gone; the correction,
     `STEER_REVIEWER` and LOOK lines stay, the correction check on the new subject.
   - b. `reboot`'s wake line is `owedWakeChecks`. Per project, `noWakeOwed` takes the registration's start
     (`registeredStart`) and the project's newest job by `startedAt` (`byStart`, the comparator `allJobs` now uses too).
     The job owed a wake when it has ended (its state is not in `LIVE_STATES`), its `finishedAt` is before the start,
     and no completion slot of its `notify/delivered/` (`completionSlots`, imported from `src/job/wake-delivery.ts`) has
     a folder time (lstat `mtimeMs`) before the start. Such a project gets today's line and words (`heldWake`, the old
     test unchanged). Every other project gets `PASS 5.11 <project>: no wake was owed at its coordinator's start
     (<reason>)` with one of the four reasons of the ticket; the heard time is the earliest slot before the start. A
     failed read is a FAIL under today's words: a missing registration or a start that is no time (`registeredStart`'s
     errors), a record that does not read (`jobsOf`), an ended job with no `finishedAt` (`the record of its newest job
     <id> names no time it ended`), a link on the way to `notify/delivered/` (`entriesOf`). The block's count of lines
     stays the same.
   - c. Comments cite by name (`src/runtime/wrapper.ts, \`deadlineSteerText\``, `hook/steering.ts, \`settle\``,
     `src/job/wake-delivery.ts, \`completionSlots\``); the citation test passes. The Polish summary's R-149 sentence now
     says what 5.14 reads, and a new last sentence says what the 5.11 wake line reads.
3. `test-seat-check.mjs`'s Polish summary (Change 3): the R-149 sentence on 5.14, and a sentence on the D-234 cases and
   the reboot seat.

## Fails before

My own run, since `adrian-rebuild/tools/fails-before.mjs` takes only paths under `test/` (`fails-before: no new or
changed test file under test/`). Its method by hand: `git archive --format=tar HEAD | tar -x -C <scratchpad folder>`
at `HEAD` `73f051ee`, the final test file with Change 1 copied over it, and in that folder:

`node --test --test-reporter=spec adrian-rebuild/tools/test-seat-check.mjs` → exit 1, tests 336, pass 313, fail 23.

The named cases (AC-2):

```
✖ a. 5.14: a steered job whose steer/delivered/ is an empty folder passes, found by its log line
     + "FAIL 5.14 a job's steer/delivered/ holds a claim: no job's steer/delivered/ holds a claim",
       (and the log check and the correction check with the same reason)
✖ b. 5.14: a newer job that only Limen's notice steered leaves the coordinator's steered job the subject
     + `FAIL 5.14 that job's session holds the correction "Coordinator correction: …" in what the model received:
        its session holds none in a tool result or a user message`
✖ c. 5.11: a project whose newest job's wake was heard before its coordinator's start passes, saying so
✖ d. 5.11: a project whose newest job has not ended passes, saying so
✖ e. 5.11: a project whose newest job ended after its coordinator's start passes, saying so
✖ g. 5.11: an owed wake delivered at this start is judged, and passes after the context message
     each: + 'FAIL 5.11 beta: its newest coordinator session holds the context message, then the owed wake:
              it holds no wake'   (and no PASS line with a reason)
✔ f. 5.11: a project owed a wake whose newest coordinator session holds none fails, the one failure
```

In b the old tool takes `JOB_NOTICE`, the newest job with a claim, whose session holds only `Limen notice:`.

The other 16 failing tests follow from the new passing seat and the new check names:
- `reboot: every check passes on a seat that holds what the block's steps leave` (beta's FAIL above);
- the 10 `reboot` cases 156–165 of the case loop and the 3 F1 tests on the `reboot` seat: beta's FAIL comes beside the
  one they expect;
- `coordinator` case 93 (the log line removed): the old tool's one FAIL is `that job's log says "steered: …"`, not the
  two expected; case 94 (the log line is Limen's notice): the old tool passes, exit 0;
- the extra test "5.11: a newest job that ended with no time it ended fails the wake line, naming it": the old tool
  fails beta, not alpha.

The rewritten R-149 test passes before and after: the old tool's subject, the newest job with a claim, is `JOB_DONE`
too.

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 336, pass 336, fail 0.
- AC-2: `## Fails before`.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0 ("Checked 2 files … No fixes applied.").
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors" (run again after this file was written).
- `npx tsc --noEmit` → exit 0.
- AC-5 (judgment), what I checked:
  - no new command and no write: the change adds only reads through `optionalText`, `entriesOf` and `info` (lstat);
    `READ_ONLY` is unchanged, and "READ_ONLY: every command each block's checks ask for is on the list" passes;
  - the two new imports write nothing at load: `src/runtime/wrapper.ts` and `src/job/wake-delivery.ts` imported from an
    empty working folder with an empty `HOME` in the scratchpad left both empty, and the listing of `/tmp` unchanged;
  - the notice's words come from `deadlineSteerText`, called twice; the tool holds no copy of them.
- The gate, the main session's run: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/seat-check-steer-and-wake.gate`
  → exit 0, 3135/3135, the tools' tests 781/781, 844 s.
- Review: round 1 `PASS` (`review.md`).
- Unmeasured: both blocks on the seat, against real job logs, real `notify/delivered/` folders and real coordinator
  sessions. No `plan.md` → `## Measurement` M-NN fits (they measure tokens, times and touchpoints, not seat checks).
  The measurement is the next seat window's blocks `coordinator` (5.14) and `reboot` (5.11), where a false `FAIL` is a
  `Tools:` commit again (D-196 (2)).

## Deviations

1. The table row whose check goes (`that job's log says "steered: …"`, `JOB_DONE`'s log set to `started\n`), which the
   ticket does not name, is now the row whose `JOB_DONE` log holds only `steered: ${NOTICE}`. It expects the finding
   check and the correction check to fail, and so shows the failing side of the notice rule; deleting it was the other
   choice, since the row that removed `steer/` now makes its old change.
2. One test beyond a–g: an ended newest job with no `finishedAt` fails the wake line, naming the job (Change 2b's
   failed read, z. 1).
3. `allJobs`' comparator moved into `byStart`, so "newest by `startedAt`" is one rule for 5.14 and the 5.11 wake line.

## Open points

1. `completionSlots` alone counts every name in `notify/delivered/`, a temporary file of `src/atomic-write.ts`
   (`TEMPORARY_NAME`) too, which `deliveredSlots` of `src/job/wake-delivery.ts` leaves out. A temporary file left there
   from before the start would read as a heard wake and give a false PASS. The ticket names only `completionSlots`; no
   code writes a temporary file into that folder as far as I found (a slot arrives by `atomicRenameSync` of the claim
   folder), so I kept to the ticket.
2. "Ended" is "not `starting` or `running`" (`LIVE_STATES`, as `newestJob` reads it). `JOB_STATES` of
   `src/job/record.ts` are those two and the terminal states, so this is `isTerminal` of `src/job/job.ts` for every
   record that reads.
3. Jobs whose `startedAt` does not read as a time sort as `allJobs` sorted them before (the comparator gives `NaN`);
   the change keeps that order and does not judge it.
4. The ticket's Risk stands: a coordinator's steer whose text starts with a minute count and ` min left before the
   timeout: ` reads as Limen's notice. If `deadlineSteerText` ever gives a worker and a reviewer asks that start with
   the same letters, `NOTICE_WORDS` grows by them and a third role's notice would read as a coordinator's steer; the
   test of case b and the row of Deviation 1 use the worker's notice and would not show it.
5. Review round 1, note 2: the ticket's Risk names `accepted` as the last write of a delivered slot's folder, but
   `refreshClaim` (`src/job/wake-delivery.ts`) rewrites `live` in the claim folder until the claim is confirmed and
   renamed, so the folder time can be the last heartbeat. The error goes one way: a later time turns a heard job into
   a judged one, a false `FAIL`, never a false `PASS` (z. 1); a false `FAIL` on the seat is a `Tools:` commit again.
