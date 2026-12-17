<!-- PL: Wynik R-251 (17.12, przy 3d1d5c5a, szkic implementera): 50 handlerów runtime'u, jobów, hooków i reszty src/
zniknęło z THROWLESS_HANDLERS (lista pusta): 6 przeszło na bestEffort jako kanał poboczny, 8 na wartość bez handlera, a
36 stoi w 20 funkcjach z listy wyjątków skanu z powodem, w tym jedno orSweepFailure dla wszystkich elementów przebiegu
sweepa. Rzut wrappera ma kod TRANSPORT_MISSING, cztery rzutowania zniknęły (plik runu grupy czyta walidator), awaria
poboczna zapisuje się raz, a krok uszkodzonego rekordu nazywa gałąź joba. Stan: zamknięty 17.12 (bramka
4563/4563, fails-before 9 z 403, recenzja PASS w rundzie 1). -->

# R-251 outcome

## What was done

1. **Handlers** (Change 1, AC-8). The 50 counted handlers of the 26 files leave `THROWLESS_HANDLERS`, which is empty: 6
   take R-236's form (c), a side channel through `bestEffort` or `bestEffortSync` with a sink; 8 take form (b), a value
   or an explicit condition with no handler (`recordOrDamage`, `recordOrDamageSync`, `unlessMissing`, `hasCode(…,
   "ENOENT")`); and 36 stand in 20 functions listed in `HANDLER_EXCEPTIONS` with their reasons (R-240 Decision 1), as
   R-249's and R-250's per-item failures do (a marker as a value through a listed function, never a sorting sink; R-234
   Decision 5). The table below gives each its form and reason.
2. **One function for the sweep's items.** `orSweepFailure` (`src/runtime/reap.ts`, beside `JobFailure` and
   `eachRecord`) gives a work's value as `done` or what it threw as `failed`; the sweep's 14 per-item handlers (a job, a
   research question, a reading of the foreign work, a step of a project or of the run) take it, and each caller names
   the failure with its place as before, so the run still ends with the worst class among them, a defect's internal one
   included (`runFailure`, `stepFailure`).
3. **The other ratchets** (Change 2). The throw of `requiredEnvironment` (`src/runtime/wrapper.ts`) is Limen's error,
   class internal, code `TRANSPORT_MISSING` (T-02: only Limen's launcher starts a wrapper), with its `CODE:` test and
   its line in `docs/commands.md`. `src/runtime/pi-api.ts` held no `JSON.parse` at `5cdb8b98` (`JSON_PARSE` 0), so
   nothing was left there. The four casts became typed values: `isTerminal` compares each terminal state
   (`src/job/job.ts`); `parseDuration` reads the unit's milliseconds from a map; `toolDetail` reads a field by
   `Reflect.get` (`src/runtime/stream.ts`); and the run file of a group (`src/job/group-cabinet.ts`) is a typed value of
   `runOf`'s checks (Deviation 1).
4. **Side failures recorded once** (Change 3, R-234 review round 2 notes 1 and 2, R-234 Open point 3).
   `recordSideFailure` (`src/job/record.ts`) appends the log line first and writes the record after it, so a log that
   cannot be appended leaves the record as it was, and a write again records the failure once. The steering hook keeps
   one entry per failure, by its channel and message, and none already written this session, so a failure each timer
   walk meets again neither grows the list nor is written twice; `keepFailures` writes every kept failure in one pass,
   and a handler that comes while another writes awaits that write first, so two handlers at once record a failure once,
   and a failed write is the second handler's failure too, before its walk hands anything over (R-234 Decision 4).
5. **The damage step names the branch** (Change 4, R-237 Open point 4). `jobWork` (was `jobWorktrees`) also reads, only
   for a repository whose listed worktrees hold no branch `limen/<id>`, whether that branch exists (`branchTip`), and
   the step names it: `git's worktree list names no worktree of job <id>; the branch limen/<id> of <repository> holds
   the job's work, and no worktree holds it`. The read stays inside the step's `bestEffortSync`.
6. **Ratchets** (Change 5): see "Ratchets".
7. **Tests** (Change 6): see "Tests" and "Fails before".

## Each former handler and its new form

(a) rethrow or wrap; (b) explicit condition, any other failure thrown, or a value with no handler; (c) side channel
through `bestEffort` or `bestEffortSync` with a sink; (x) listed exception of `HANDLER_EXCEPTIONS` (R-240 Decision 1).
Lines are those of `3d1d5c5a`.

| Handler | Form | Reason |
| --- | --- | --- |
| `hook/communication.ts:255` `ownerEntries`, the blocks and the footer | (c) | `bestEffort` with `channelSink(failures, FOOTER)`; the handler keeps the failures as before (`keepFailures`: a job's record, a coordinator's refusal file). |
| `hook/communication.ts:457` `sideWork` | (c) | `bestEffortSync` with the same sink: a side channel of a synchronous step, kept for the handler's write (R-234 Decision 3). |
| `hook/statusline.ts:128` `statusFooter`, a refresh | (c) | `bestEffort` whose sink stops the refresh's timer and notes it once, as before. |
| `src/job/criteria-runs.ts:245` `atTip`, the worktree | (x) | `reasonOf`: a worktree git cannot make is the run's reason, recorded with its outcome (R-159). |
| `src/job/criteria-runs.ts:256` `atTip`, the removal | (c) | `bestEffort` whose sink appends the job's log line, the same words; a failed append is the run's failure, as before. |
| `src/job/criteria-runs.ts:322` `gateOf` | (x) | Unchanged code, listed: Limen's typed failure of the gate's reads is the gate's reason, a skipped gate; any other error goes on. |
| `src/job/criteria-runs.ts:420` `runOne` | (x) | `reasonOf`, as `:245`: a command whose scope does not start is that ID's reason. |
| `src/job/group-control.ts:592` `printGroupStatus` | (c) | `bestEffort` whose sink prints the diagnostic, the same words: the next round's start is a side step of a status. |
| `src/job/group-control.ts:759` `stopMemberJob` | (x) | Unchanged code, listed: a member's failed stop is its line of stop-report.json with `stopCause`'s class. |
| `src/job/group-control.ts:890` `landJobLine` | (b) | No handler: `recordOrDamage` gives NOT_MIGRATED and BAD_DATA as values, the line's code, as the handler took them. |
| `src/job/group-rounds.ts:224` `startRound` | (x) | Unchanged code, listed: a team's round that does not start is its round file `(round not started: …)`. |
| `src/job/land-conditions.ts:125` `readableRecordSync` | (b) | No handler: `recordOrDamageSync`; BAD_DATA is kept in `unread`, NOT_MIGRATED thrown, as before. |
| `src/job/land-conditions.ts:142` `blockingOf` | (x) | Unchanged code, listed: git's environment failure is what blocks the land (the note of R-071). |
| `src/job/landing.ts:313` `closingAgain` | (x) | Unchanged code, listed: an environment failure of the rounds' count is rounds unknown, named beside the land (R-185 F1). |
| `src/job/migration.ts:544` `groupLines` | (x) | `readableRun`, which holds the run's read alone: Limen's typed error of a run file is its line by code. |
| `src/job/migration.ts:569` `archivedRecords` | (b) | No handler: `recordOrDamage`; BAD_DATA counts as damaged, any other typed error is thrown, as before. |
| `src/job/read-only.ts:140` `readOnlyEffect` | (x) | Unchanged code, listed: any error of the check is `unproven` with its words (R-045 Decision 12, Decision 17 F4). |
| `src/job/read-only.ts:179` `takenState` | (x) | Unchanged code, listed: a state that cannot be taken is the words of the launch failure or of `unproven`. |
| `src/job/read-only.ts:235` `readStartState` | (b) | No handler: `unlessMissing` gives a missing start state; any other failure throws to `readOnlyEffect`, `unproven` (Deviation 4). |
| `src/job/reference.ts:201` `recordOrDamage` (local) | (b) | No handler: `damagedAsWord` takes `recordOrDamage` of `src/job/record.ts`; BAD_DATA is `damaged`, NOT_MIGRATED thrown, as before. |
| `src/job/result.ts:54` `resultLine` | (x) | `readResult`, which now holds the one read: the rule's BAD_DATA is a value, the line's `not readable`. |
| `src/job/result.ts:77` `verdictSource` | (x) | `readResult`, as `:54`: the review's reason; `resultView` throws it, as before. |
| `src/job/statistics.ts:405` `readJob` | (b) | No handler: `recordOrDamage`; `unparsed` makes BAD_DATA `damaged` and throws NOT_MIGRATED, as before. |
| `src/job/steer-inbox.ts:148` `deliveredSteers` | (b) | No handler: `entryText` reads a text only when `stat` (`unlessMissing`) finds a file there; nothing there or a folder is none (Deviation 3). |
| `src/job/usage.ts:276` `jsonlFiles` | (b) | `transcriptFiles` keeps its ENOENT check, an absence the scan reads; `sessionFiles` takes `unlessMissing` (ENOENT, ENOTDIR), as before. |
| `src/main.ts:35` `main` | (x) | Unchanged code, listed: the shared wrapper, the one ending of every command (D-028, T-02). |
| `src/main.ts:78` `internalRun` | (x) | Unchanged code, listed: the job wrapper's own run records its failure in the job's record and exits 1 (R-013). |
| `src/operation.ts:206` `cleanedUp` | (x) | Unchanged code, listed: a cleanup's failure joins the step's in one error, which every caller throws or wraps. |
| `src/parser.ts:463` `tryParse` | (x) | Unchanged code, listed: the parser's usage error is no values for a caller that asks whether a line parses. |
| `src/runtime/foreign-work.ts:261` `fileOwners` | (x) | Unchanged code, listed: an owner's read that fails is a failed reading, its timer listed and named (D-206). |
| `src/runtime/foreign-work.ts:288` `foreignEngines`, a registration | (x) | `orSweepFailure`: named in the report's `unread` and among the run's failures, as before. |
| `src/runtime/foreign-work.ts:295` `foreignEngines`, the processes | (x) | `orSweepFailure`, as `:288`. |
| `src/runtime/foreign-work.ts:343` `readForeignWork` | (x) | Unchanged code, listed: ENOENT is no report, any other failure REPORT_UNREADABLE as a value. |
| `src/runtime/launcher.ts:65` `finalOutcome` | (x) | Unchanged code, listed: the client function's failure of a run with no final line is the run's outcome. |
| `src/runtime/pi-api.ts:1127` `recorded`, a throw | (x) | `guardedCall`, the same code moved out of `recorded`'s arrow so the list names it: `afterRefusal` writes a guard's refusal and rejects with the error. |
| `src/runtime/pi-api.ts:1130` `recorded`, a rejection | (x) | `guardedCall`, as `:1127`. |
| `src/runtime/queue-diagnosis.ts:42` `unitsRead` | (c) | `bestEffort` with a sink that keeps the failure, named in place of the rankings, the same words: a reading taken for the record. |
| `src/runtime/reap.ts:105` `eachRecord` | (x) | `orSweepFailure`: a job that fails to read or whose work fails is returned, and the other jobs go on. |
| `src/runtime/research-step.ts:113` `researchStep`, a wake | (x) | `orSweepFailure`: the question's failure, named by its record. |
| `src/runtime/research-step.ts:131` `researchStep`, a question | (x) | `orSweepFailure`, as `:113`. |
| `src/runtime/resuming.ts:138` `resumeJob` | (x) | `orSweepFailure`; a held-back resume is a line and any other failure the job's, read from the value with `heldBack`, as before. |
| `src/runtime/resuming.ts:220` `releaseOwedWake` | (x) | `orSweepFailure`: the job's failure. |
| `src/runtime/sweeping.ts:227` `sweepSeat`, the start queue | (x) | `orSweepFailure`: the run's step `the start queue`. |
| `src/runtime/sweeping.ts:286` `reportForeignWork` | (x) | `orSweepFailure`: the report's failure is the step `FOREIGN_WORK`'s. |
| `src/runtime/sweeping.ts:348` `sweepProject`, a step | (x) | `orSweepFailure`: a step's failure is the project's, its jobs' failures their own. |
| `src/runtime/sweeping.ts:419` `dailySteps`, the stamp's read | (x) | `orSweepFailure`: `<root> (daily stamp)`. |
| `src/runtime/sweeping.ts:459` `dailySteps`, a step | (x) | `orSweepFailure`: `<root> (daily <step>)`. |
| `src/runtime/sweeping.ts:469` `dailySteps`, the stamp's write | (x) | `orSweepFailure`: `<root> (daily stamp)`. |
| `src/runtime/sweeping.ts:511` `ringUnheard` | (x) | `orSweepFailure` over `ringFor`, the loop's body moved into a function: the job's failure. |
| `src/runtime/wrapper.ts:934` `runningLimit` | (x) | Unchanged code, listed: LIMITS_UNREADABLE or NO_PUBLISHED_COPY ends the job failed, kind internal (D-095). |

No main-path failure moved onto `bestEffort`: its six new sites are the coordinator's chat entries, a hook's side work,
the status line's refresh, a criteria run's worktree removal, a status's next-round start and the queue diagnosis's
reading, each a side channel whose failure its sink names where it did before.

### The listed functions

R-240 Decision 1 lets a part keep a handler that gives its error back as a value, or one on a code that is no absence,
with its reason; R-234 Decision 5 and R-249 Decision 1 (1) keep `bestEffort` for side channels. The twenty functions
added to `HANDLER_EXCEPTIONS` (28 entries before, 48 after) are: `orSweepFailure` (`src/runtime/reap.ts`, 14 sites),
`reasonOf` (`src/job/criteria-runs.ts`, 2), `readResult` (`src/job/result.ts`, 2), `guardedCall`
(`src/runtime/pi-api.ts`, 2) and `readableRun` (`src/job/migration.ts`, 1), each new or moved to hold its handler; and
`fileOwners`, `readForeignWork`, `finalOutcome`, `runningLimit`, `gateOf`, `stopMemberJob`, `startRound`,
`readOnlyEffect`, `takenState`, `blockingOf`, `closingAgain`, `main`, `internalRun`, `cleanedUp` and `tryParse`,
unchanged, one handler each. `orSweepFailure` and `reasonOf` take their work as a parameter, as R-250's
`orProjectFailure` and R-249's `orWatchFailure` do, and their reasons name every use; `guardedCall` holds two handlers,
the synchronous throw and the promise's rejection, both ending in `afterRefusal`'s throw, which the scan cannot read
through a returned promise.

## Codes

| Site | Code | Class | Why |
| --- | --- | --- | --- |
| `requiredEnvironment` (`src/runtime/wrapper.ts`), a transport name its launcher sets and did not | `TRANSPORT_MISSING` (new) | internal, exit 5 | only Limen's launcher starts a wrapper, so a missing name is Limen's defect; the job ends `failed`, kind `internal` (`failInternalJob`); `docs/commands.md` names it in the row of class 5 |
| `runOf` (`src/job/group-cabinet.ts`), a run file field of another form or missing | `GROUP_RECORD` (existing) | refused, exit 1 | R-206 Decisions 11 and 12, now for every field of the typed run; `docs/groups.md` says so |

## Ratchets

| Ratchet | Before | After |
| --- | --- | --- |
| `THROWLESS_HANDLERS` | 26 entries, 50 handlers (`5cdb8b98`) | none (`{}`) |
| `HANDLER_EXCEPTIONS` | 28 entries | 48 entries (the twenty functions above) |
| `UNTYPED_THROWS` | 1 (`src/runtime/wrapper.ts`) | 0 |
| `JSON_PARSE` | 0 | 0 |
| `CASTS.runtime` | 5 | 1 (`src/picture/frontmatter.ts:57`, R-082's) |
| `CASTS.test` | 0 | 0 |

No baseline rose; `DEBT_SUPPRESSIONS` and the registry's lists are untouched.

### Left for R-082

- `CASTS.runtime` 1: `Object.create(null) as LineMap` in `src/picture/frontmatter.ts:57`, with the front-matter parser's
  split.
- `THROWLESS_HANDLERS`, `UNTYPED_THROWS` and `JSON_PARSE` are at zero; `src/outcome.ts`, `src/operation.ts` and
  `src/picture/frontmatter.ts` hold no counted handler, no `throw new Error(` and no `JSON.parse`. `cleanedUp`
  (`src/operation.ts`) is a listed exception, not a counted handler.
- The end of `UNTYPED`: `failureOf` (`src/outcome.ts`) still maps a plain `Error` to `UNTYPED`, exit 1.
- The lint configuration.

## Failures that now surface (open point 11)

- A group's run file that lacks a field every start of a group writes (`id`, `root`, `feature`, `startedAt`, `teams`,
  `workersPerTeam`, `deadline`, `reserveMs`, `stopped`, a member's `id`, `team`, `role` or `deadline`), or that holds
  one of another form, a route, a start's failure, a lead's session or pane included, is `GROUP_RECORD` naming the
  field, at every reader of the run, where the cast took whatever the file held and a later read met `NaN`, `undefined`
  or a `TypeError`.
- A job's wrapper run without a transport name is `TRANSPORT_MISSING` (internal) in the job's failure detail, where it
  was an untyped `Error`.
- A side failure whose log line cannot be appended no longer lands in the record's `sideFailures` once per retry, and a
  failure two steering handlers kept at once is in the record once.
- A damaged record of a job whose worktree is gone names the branch that still holds its work.

## Tests

New, each in the file of its module (T-29):

- `test/runtime/wrapper.test.ts`: "TRANSPORT_MISSING: a job's wrapper run without a transport name its launcher sets
  fails as an internal error that names it".
- `test/job/record.test.ts`: "BAD_DATA: a damaged record of a job whose worktree is gone names in its step the job's
  branch, which still holds its work"; "recordSideFailure whose log cannot be appended leaves the record as it was, so
  writing the failure again records it once".
- `test/hook/steering.test.ts`: "a side failure kept for the next event is recorded once when two tool results come at
  once".
- `test/job/group-cabinet.test.ts`: "both readers refuse as damaged a run file whose root, start, deadline, stop,
  member's deadline or team's route is not of Limen's form, by the field's name alone".
- `test/structure.test.ts`: the baselines above and the twenty listed functions.

Changed fixtures, which held run files no start writes (Deviation 1): `test/job/group-cabinet.test.ts` (the older
Limen's run with a lead, and `finishedRun`), `test/picture/activity.test.ts`, `test/cli/migrate.test.ts` (`groupRun`),
`test/cli/stop.test.ts` and `test/job/reference.test.ts` (the two `JOB_OTHER_TEAM` runs), with `RUN_STARTED` and
`branchAt` in `test/plant.ts`.

## Fails before

I did not run the new tests at `3d1d5c5a`: both ways I tried, a copy of the tree at `3d1d5c5a` in the scratch folder and
the four changed modules restored from `git show 3d1d5c5a:` for one run, were refused by the session's auto-mode check
as the main session's `fails-before.mjs`'s work, so that check is the proof. What each test meets at `3d1d5c5a`, read
from the code:

- TRANSPORT_MISSING: `runInternalJob` rejects with a plain `Error` that has no `class` and no `code`, so
  `assert.rejects`'s object fails.
- The damage step: the message ends its step at `git's worktree list names no worktree of job <id>`, with no branch.
- `recordSideFailure`: the transition writes the record before `appendLimenLog` throws `EISDIR`, so the record holds the
  failure after the failed write and twice after the second.
- Steering: both handlers find the kept failure at `state.failures[0]`, unnamed until their writes end, and each writes
  it, so the record names `steer rejection` twice.
- The run file: the cast takes every one of the six values, so each read gives `no refusal`.
- `test/structure.test.ts`: seen failing at the start of this run, on the sources of `3d1d5c5a` with the new baselines
  put in by hand: `T-01: the handlers …` listed the 50 handlers of the 26 files, and `T-27: the casts …` gave `5 casts,
  baseline 0` (the new baseline is 1, which 5 fails too); `UNTYPED_THROWS` 0 fails on the wrapper's site, and `R-240
  Decision 1: each listed handler exception …` fails on the five listed functions that do not exist there.

The changed fixtures pass at `3d1d5c5a` too: they only add fields every start writes.

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-251.fails`
→ exit 0: the new and changed test files run against `3d1d5c5a`'s code (under the gate's private `TMPDIR`; the run of
the nine changed files exits 1 there), tests 403, pass 394, fail 9, the five tests above and the four ratchets, as read:

```
✖ a side failure kept for the next event is recorded once when two tool results come at once
✖ both readers refuse as damaged a run file whose root, start, deadline, stop, member's deadline or team's route is not of Limen's form, by the field's name alone
✖ BAD_DATA: a damaged record of a job whose worktree is gone names in its step the job's branch, which still holds its work
✖ recordSideFailure whose log cannot be appended leaves the record as it was, so writing the failure again records it once
✖ TRANSPORT_MISSING: a job's wrapper run without a transport name its launcher sets fails as an internal error that names it
✖ T-01: the untyped throw new Error( sites in src/ and hook/ are as many as their baseline count
✖ T-27: the casts in src/, hook/, bin/ and seat/ other than as const are as many as their baseline count
✖ R-240 Decision 1: each listed handler exception names a function of its file that holds a handler the scan would count
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's
```

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-251.gate` → exit 0:
tests 4563, pass 4563; tools 872, pass 872.

## Proof

By D-161 (a), without the full gate and without `fails-before.mjs`, both the main session's; from the repository root,
`node --test` under the gate's private `TMPDIR` (`adrian-rebuild/tools/gate-env.mjs`):

| Command | Exit | Counts |
| --- | --- | --- |
| AC-1: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 154 / 154 pass |
| AC-2: `node --test test/runtime/foreign-work.test.ts test/runtime/pi-api.test.ts test/runtime/research-step.test.ts test/runtime/resuming.test.ts test/runtime/launcher.test.ts test/runtime/queue-diagnosis.test.ts test/runtime/reap.test.ts test/runtime/wrapper.test.ts test/cli/seat-sweep.test.ts` | 0 | 272 / 272 pass |
| AC-3: `node --test test/job/migration.test.ts test/job/criteria-runs.test.ts test/job/group-control.test.ts test/job/read-only.test.ts test/job/land-conditions.test.ts test/job/result.test.ts test/job/group-rounds.test.ts test/job/landing.test.ts test/job/reference.test.ts test/job/statistics.test.ts test/job/steer-inbox.test.ts test/job/usage.test.ts test/job/record.test.ts` | 0 | 233 / 233 pass |
| AC-4: `node --test test/hook/communication.test.ts test/hook/statusline.test.ts test/hook/steering.test.ts test/operation.test.ts test/parser.test.ts` | 0 | 186 / 186 pass |
| AC-5: `git grep -n -e 'throw new Error(' -- src/runtime` | 1 | no line |
| AC-6: `npx tsc --noEmit` | 0 | |
| AC-7: `npx biome check --error-on-warnings src hook test` | 0 | 453 files |
| The files that write group runs or read the changed modules: `test/cli/migrate.test.ts test/cli/stop.test.ts test/runtime/stream.test.ts test/job/job.test.ts test/help.test.ts test/references.test.ts` | 0 | 131 / 131 pass |
| `test/job/group-cabinet.test.ts test/job/group-events.test.ts test/job/group-rounds.test.ts test/job/group-control.test.ts test/job/finalize.test.ts test/picture/activity.test.ts test/project/project-wake.test.ts test/hook/wake.test.ts test/hook/group-peer.test.ts test/job/group-packet.test.ts` | 0 | 229 / 229 pass |
| `test/cli/group.test.ts test/cli/land.test.ts test/cli/continue.test.ts test/cli/abandon.test.ts test/cli/spawn.test.ts test/operation.test.ts test/old-names.test.ts test/project/git.test.ts`, in one run with migrate, stop and reference before their fixtures were completed | 1 | 654 tests, 649 pass; the 5 failures were the three migrate tests and the two `JOB_OTHER_TEAM` tests whose fixtures are now complete and pass above |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

The first run of the group unit tests failed two tests on fixtures that held no `root` or no member's `deadline`
(`invalid root in group …: expected a text`, `invalid members[0].deadline in group g1: expected a number`); the first
load of the structure test failed with `ReferenceError: Cannot access 'TEAM_ROLE' before initialization`, since
`src/job/group-cabinet.ts` and `src/job/record.ts` import each other and the role's words were read at load; they are
literal words now. The first Biome run asked to format two files, which `npx biome format --write` did.

## Deviations

1. **The run file's validator requires what every start writes.** Change 2 asks a validator's value for the cast of
   `runJson`, which R-231 Deviation 5 kept, since "a validator of the whole type would have to invent defaults that
   change what an old run does". `runOf` now builds the typed run: the fields the first group start (`a95d64da`) already
   wrote are required (`id`, `root`, `feature`, `startedAt`, `teams`, `workersPerTeam`, `deadline`, `reserveMs`,
   `stopped`, `members` with each member's `id`, `team`, `role` and `deadline`); the fields an older run lacks are
   optional with no default, `routes` (before per-team routes, `fce1400f`) and `closed` among them, which `GroupRun` now
   types as optional, as `teamRoute` and the round's advance already read `routes` and R-206's check read `closed`
   ("once there"); `rounds` and `round` keep their defaults; and every field no reader takes stays as the file holds it,
   so a writer that rewrites the run keeps an older run's route words. A run file no start wrote, as the hand-made runs
   of five test files were, is `GROUP_RECORD`; those fixtures gained the missing fields. The member's role takes `team`,
   `worker` and the older `coordinator`.
2. **Files outside the ticket's lists**: `docs/commands.md` (`TRANSPORT_MISSING`), `docs/jobs.md` (the step's branch
   words), `docs/groups.md` (a run that lacks a field), `test/plant.ts` (`RUN_STARTED`, `branchAt`) and the fixtures of
   Deviation 1.
3. **A delivered steer's text is read only when it is a file.** `entryText` (`src/job/steer-inbox.ts`) asks `stat`
   first, so a FIFO or another file that is no regular file in a text's place counts unread with no read, where
   `readFile` on a FIFO with no writer waits. No test covers the FIFO.
4. **The read-only start state goes through `unlessMissing`.** A path below a file (ENOTDIR) is `missing` now, and a
   start state that cannot be read is `unproven` with the error's own words (`readOnlyEffect`), where it was `<file>
   cannot be read: <error>`.
5. **`reasonOf` takes a synchronous throw too.** A `startCriterion` that threw at once escaped `.then` and ended the
   run; it is now that ID's reason, as a rejection was.
6. **Steering's second handler waits.** A handler that comes while another writes the kept failures awaits that write
   and fails with it, so no entry is handed over while a failure is still unwritten (R-234 Decision 4); before, each
   handler wrote on its own, which is what wrote a failure twice.
7. **`recorded`'s arrow became `guardedCall`**, so the list names a function of its own rather than the arrow `wrapped`.

## Unmeasured

- How often the failures that now surface happen on the seat, a run file that lacks a field among them: `unmeasured`; no
  metric of `plan.md` → `## Measurement` counts them, and the seat's runs of 9.2 and 9.3 exercise them (Risk).

## Open points

1. The new tests were not run at `3d1d5c5a` here (Fails before); the main session's `fails-before.mjs` run decided:
   9 of 403 fail there, the five new tests and the four ratchets.
2. A run file on the seat that lacks a field every start writes stops reading as `GROUP_RECORD`; the group module is off
   by default and `limen migrate --dry-run` names such a run as one whose run file does not read.
3. `HANDLER_EXCEPTIONS` holds 48 entries; `guardedCall` exempts two handlers, every other new entry one.
4. The FIFO in a delivered text's place (Deviation 3) has no test; one would need its own process, as the group wake's
   FIFO test does.
5. R-234's note 1, the timer's walk that grew the kept list without bound, has no test that fails before this change:
   the growth stayed in memory and never reached the record; the `Map` keyed by channel and message ends it (review
   round 1 note 1).
6. `entryText` (`src/job/steer-inbox.ts`) calls `stat` and then `readFile`, so an entry removed between the two fails
   `limen stats --signals` with `ENOENT`, which the old `noText` read as none; a race only (review round 1 note 4).
