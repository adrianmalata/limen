<!-- PL: Wynik R-234 (16.12, po dwóch rundach recenzji, PASS w rundzie 2): hooki dostarczania (`hook/wake.ts`,
`hook/steering.ts`, `hook/finish.ts`) i `src/job/wake-delivery.ts` nie mają już żadnego handlera, który kończy się
bez rzutu; każdy z 40 handlerów i oba `watcher.on("error")` rzucają dalej, sprawdzają jawny warunek albo idą przez
`bestEffort` lub `bestEffortSync` do zlewu z Decyzji 1, co pokazuje tabela. Runda 1 (decyzje 4–6): steering zapisuje
zachowane błędy na początku następnego zdarzenia, przed przekazaniem wpisu, więc przekazany steer nie ginie;
`notMigratedReason` czyta odmowę NOT_MIGRATED jako wartość z `src/job/record.ts`; dziewięć handlerów `EEXIST`
sprawdzono jeden po drugim. `## Fails before` to przebiegi sesji głównej; uwagi rundy 2 przeniesione do
notatki R-238. Stan: zamknięty. -->

# R-234 outcome

## What was done

1. **`src/side.ts`** (Decisions 1 and 3 (1)). `SideFailureSink.add` may return a promise, which `bestEffort` awaits, so
   a failed write of a sink is its caller's failure. New `SyncSideFailureSink` (a synchronous `add`) and
   `bestEffortSync(sink, channel, work): T | undefined` for synchronous code; `listSink` returns a
   `SyncSideFailureSink`, so it serves both. The module comment says why the second function exists.
2. **The handler scan** (`test/structure.test.ts`, Decision 3 (1) and (3)). It counts no handler in `bestEffort` or
   `bestEffortSync` of `src/side.ts` (`BEST_EFFORT`), and it reads `EEXIST` as an explicit condition with the
   absence codes. Fixtures: R-240's `hasCode(error, "EEXIST")` form moved from the counted cases to the uncounted ones,
   with a joined `hasCode(error, "EEXIST") || missingPath(error)` form; the counted list keeps another code
   (`hasCode(error, "EACCES")`); the exclusion test covers both functions and a third, counted, function.
3. **The four files reach zero** (Change 1). `THROWLESS_HANDLERS` lost `hook/finish.ts`, `hook/steering.ts`,
   `hook/wake.ts` and `src/job/wake-delivery.ts`; `git grep 'catch {'` finds none in them (AC-3). The forms are in
   the table below.
4. **N8** (Change 2). `undamaged(job, read)` is `bestEffortSync` with the sink of the job's damage (the `damaged` map),
   so any failure of one job, not only `BAD_DATA`, is that job's damage and the sweep goes on; it returns undefined, and
   each caller gives its own default (`?? "nothing"`, `?? ""`, `=== true`). `observeAdvisories`, the enrolment of
   an older running job in `observeEach`, the summary's claim and Herdr mark, and each job of `startDeliveries`
   (`attachRunning`) run inside it. `finishSweep` has no catch: `runSweep` runs it through `bestEffort` with the
   process's sink (Decision 3 (2)), and inside it the status line (`updateStatus`) and the notice of damage
   (`nameDamage`) each run through `bestEffort`. A job's damage goes to the chat and to the process's refusal file
   (`keepFailure`), so `limen status` names it.
5. **The sinks of the wake hook** (Decisions 1 and 3). A synchronous step keeps a failure of the coordinator's process in
   `WakeSession.kept` (`keptSink`), a side failure of a job's wake in `WakeSession.jobFailures`
   (`deliveryFailures`; a project's wake, which has no record, goes to `kept`). The end of each sweep and the
   shutdown write them (`keepFailures`): `kept` through `keepFailure` (chat and refusal file), `jobFailures` through
   `recordSideFailure`, each write in `bestEffort` whose sink is the process's. `keepFailure` writes the refusal file
   through `bestEffort` with the chat as its only sink, and the chat (`say`) goes through `bestEffortSync` whose
   sink turns the status line off and keeps the failure, so nothing of these steps reaches Pi's `uncaughtException`
   handler. The start chain (`registerProject`, `registeredCoordinator`, `addCoordinatorSession`,
   `startDeliveries`) ends in `bestEffort` with `startFailures`, the start's sink of `keepStartFailure` before.
6. **N9** (Change 3). `watchJobs` starts the recursive watch through `bestEffortSync`: a watch that throws (`EACCES`
   at a folder below `.limen/jobs`) is named once in the chat and the refusal file, `session_start` returns, and the
   sweep timer runs without a watcher (the listing is read on every sweep). In steering, `settle` runs each side
   channel of an entry through `bestEffortSync` with the session's list: the move to `steer/rejected/`, the claim's
   recovery, the claim, the hand-over and the receipt after it. A failed move or receipt goes on to the next entry; a
   failed claim or hand-over stops the walk, as before, so no later entry overtakes it. The handler of the event that
   walked (`tool_result`, `turn_end`, `agent_before_settle`), `session_start` and `session_shutdown` write the
   kept failures with `recordSideFailure`; the timer's walk, which has no caller, keeps its own failure with them.
   Round 1 moved the writes before the walk (Decision 4, below).
7. **N12** (Change 4). `registerProject(root)` runs through `bestEffort` with the start's sink (field `registry`): the
   chat and the refusal file name "the seat's registry of projects does not hold this project: <cause>", and the
   registry stays as it was.
8. **`hook/finish.ts`**. The result write runs through `bestEffort` whose sink is `recordSideFailure` (channel
   `result`); `context.shutdown()` sits in a `finally`, so the session ends whatever the write and its sink do.
9. **Once per session.** The wake hook names each failure once per session (`WakeSession.named`, by message, cleared
   at a session's start as the damage set is), and steering writes each side failure once per session (by channel and
   message), so a failure that every 500 ms sweep or walk meets again neither fills the chat nor grows a record's
   `sideFailures`. Since round 1 a steering write that fails is tried again at the next event (Decision 4); open
   point 3 names the copy that a retry adds to the record.

## Fix round 1 (review round 1, `ticket.md` → Decisions 4–6)

1. **Decision 4** (finding 1, `hook/steering.ts`). `tool_result`, `turn_end` and `agent_before_settle` write the kept
   side failures (`keepFailures`) before their walk, and `session_shutdown` before it stops; `session_start` still
   writes after its first walk, which hands nothing over. `keepFailures` drops a failure only once its write has
   resolved, so a write that fails throws at each next event, before its walk hands anything over, and the entries wait
   in the inbox until a write succeeds. In `walkInbox`, once an entry is handed over, each later entry's `settle`
   runs through `bestEffortSync` with the session's sink (channel `steer walk`): a later failure ends the walk and is
   kept, and the texts handed over reach the handler's patch. `agent_before_settle` marks the run's end held only
   after the write, so the timer hands nothing over while it runs.
2. **Decision 5** (finding 4). `src/job/record.ts` gains `migrationRefusalSync(jobsRoot)`, which gives NOT_MIGRATED as
   a value (`migrationRefusal`, the check that `checkedFolders` now throws); `notMigratedReason` reads it and holds no
   `bestEffortSync`, so the listing's other failures throw as before. `inboxEntry` keeps `bestEffortSync` (R-053
   Decision 7).
3. **Decision 6** (finding 5). The nine handlers the scan stopped counting when it took `EEXIST` as an expected
   condition (Decision 3 (3), Deviation 2), each checked by hand: each one's `try` holds only the operation below, and
   each operation is an exclusive create, so none goes back to the count and the scan stays as it is. An exclusive
   `atomicWrite` or `atomicWriteSync` (`src/atomic-write.ts`) opens its temp with `wx` and links it onto the name,
   which fails with `EEXIST` like `wx`.

| Handler's `EEXIST` check | Function | Operation it guards | What `EEXIST` means there |
| --- | --- | --- | --- |
| `seat/engine-setup.ts:739` | `madeStore` | `atomicWrite(store, …, { exclusive: true })` | A store of logins is there: false, and it stays. |
| `seat/github-setup.ts:633` | `folder` | `mkdir(path, { mode: 0o700 })`, no `recursive` | The folder is there; the open with `O_NOFOLLOW` and `O_DIRECTORY` after it refuses a link or a file. |
| `seat/main-watch.ts:865` | `makeWatchFolder` | `mkdir(folder, { mode: 0o700 })`, no `recursive` | The watch folder is there: false; any other failure is wrapped as `STEP_FAILED`. |
| `src/job/steer-inbox.ts:62` | `enqueueSteer` | `atomicWrite(<inbox>/<number>, …, { exclusive: true })` | Another writer took the number; the next one is tried. |
| `src/lock.ts:364` | `createLock` | `atomicWrite(path, …, { exclusive: true })` | Another lock holds the path: undefined. |
| `src/project/check-records.ts:259` | `writeCheckRecord` | `atomicWrite(<record>, …, { exclusive: true })` | A record of the commit is there, written once: false. |
| `src/research/runs.ts:330` | `writeEnd` | `atomicWrite(<end file>, …, { exclusive: true })` | The engine wrote the end file first: false. |
| `src/research/runs.ts:492` | `makeSourcesFolder` | `mkdir(folder, { mode: 0o755 })`, no `recursive` | Something stands at the name: its `lstat`, for the caller to judge. |
| `src/runtime/sweeping.ts:559` | `claimSeatEvent` | `atomicWriteSync(<marker>, …, { exclusive: true })` | Another sweep claimed the event: false. |

## Each former handler and its new form

(a) rethrow or wrap; (b) explicit condition, any other code rethrown; (c) side channel through `bestEffort` or
`bestEffortSync`. Lines are those of `0caa3a6f`.

| Handler | Form | Reason |
| --- | --- | --- |
| `hook/wake.ts:161` `coordinatorSession`, registration read | (c) | Start chain (Decision 3 (2)); sink `startFailures` (chat, refusal file, field `sessions`); the session hears no wake, as before. |
| `hook/wake.ts:166` `coordinatorSession`, session add | (c) | Same sink; the session's add is the registration's side write. |
| `hook/wake.ts:192` `keepStartFailure`, refusal write | (c) | `keepFailure`: the refusal write through `bestEffort` with the chat as its only sink (Decision 3 (2)). |
| `hook/wake.ts:401` `startInSession`, `mkdirSync` of the jobs folder | (a) | Without the jobs folder the hook has nothing to watch or sweep; `session_start` throws to Pi, which names it. |
| `hook/wake.ts:424` `registerProject(root).catch(() => {})` | (c) | N12; sink `startFailures` (field `registry`). |
| `hook/wake.ts:440` start of deliveries | (c) | Start chain (Decision 3 (2)); sink `startFailures` (field `jobs`). |
| `hook/wake.ts:626` `stopAtShutdown`, claim's `live` mark | (b) + (c) | `closeClaim`: `missingPath` is a claim confirmed or recovered since; any other failure is the wake's side failure, written before the shutdown settles. |
| `hook/wake.ts:727` `herdrCall` | (c) | Herdr reporting is advisory; `keptSink`. |
| `hook/wake.ts:815` `dropFooter`, note in `.limen/log` | (c) | The note is a side channel; `keptSink`. |
| `hook/wake.ts:825` `setStatus` | (c) | `footerLost`: the status line turns off, as before, and the failure is kept. |
| `hook/wake.ts:1029` `toast` | (c) | `say`: the chat is a side channel; `footerLost` as before. |
| `hook/wake.ts:1241` `oweWake` | (c) | No one awaits the write (Decision 3 (2)); its sink spends the attempt with the reason in the job's log, as before (`countUnconfirmed`), itself in `bestEffortSync`. |
| `hook/wake.ts:1310` `stampSweep` | (c) | The stamp claims no liveness when unwritten (F043), as before; `keptSink`. |
| `hook/wake.ts:1390` `nameProjectWake`, folder's log | (c) | The line and the log's failure go to the chat and the refusal file (`kept`), with today's chat text. |
| `hook/wake.ts:1442` `observeProjectWakes`, the wakes' folder | (c) | Every failure, not only `BAD_DATA`, is named once, and the jobs' wakes go on. |
| `hook/wake.ts:1455` `observeProjectWakes`, one wake | (c) | Every failure of one project's wake is named once and the wake left for good, as `BAD_DATA` was; the next wake goes on. |
| `hook/wake.ts:1528` `finishSweep` catch-all | (c) | N8 and Decision 3 (2): `runSweep` runs the sweep through `bestEffort` with the process's sink; display and notice each through `bestEffort`. |
| `hook/wake.ts:1620` `notMigratedReason` | (a) | No handler (Decision 5): `migrationRefusalSync` (`src/job/record.ts`) gives `NOT_MIGRATED` as a value, which stays the hook's notice; any other failure of the listing, `undefined` before, now goes to Pi from `session_start`. |
| `hook/wake.ts:1649` `undamaged` | (c) | N8 (Change 2): `bestEffortSync` with the job's damage sink, any failure. |
| `hook/wake.ts:1788` `finishedJobs`, git's landed branches | (c) | Git state unknown keeps the jobs visible, as before; `keptSink`. |
| `hook/wake.ts:492` `watcher.on("error")` | (c) | Named (`keptSink`), watcher closed, listing read on every sweep, as before. |
| `hook/wake.ts:490` recursive `watch` (no handler before) | (c) | N9: `bestEffortSync`; `session_start` no longer throws. |
| `hook/steering.ts:130` inbox folders and ready mark | (b) + (a) | `markReady`: `EEXIST` is the mark of an earlier session; any other failure, and a failed `mkdirSync`, leave no inbox, so `session_start` throws to Pi. |
| `hook/steering.ts:139` `watcher.on("error")` | (c) | The job's side failure; the timer still moves the entries. |
| `hook/steering.ts:143` `watch` | (c) | The job's side failure; the timer still moves the entries. |
| `hook/steering.ts:273` `walkInbox` catch-all | (c) + (a) | N9: each side channel of an entry through `bestEffortSync` in `settle`; a failure of the walk itself (the inbox listing, its folders) goes to the event's handler until an entry is handed over, and after that ends the walk as a side failure, so the handed texts reach the patch (Decision 4); the timer's walk, which has no caller, keeps it as a side failure. The next event writes the kept failures before its walk. |
| `hook/steering.ts:320` `settle`, claim | (b) + (c) | `takeClaim`: `EEXIST` is a claim another walk holds, the walk stops; any other failure is the entry's side failure, and the walk stops as before. |
| `hook/steering.ts:326` `settle`, hand-over | (c) | The entry's side failure; the claim is released and the walk stops, as before. |
| `hook/steering.ts:359` `inboxEntry`, read | (b) + (c) | `entryText`: `missingPath` is an entry gone; any other failure is the entry's rejection with the read's code in its log line (R-053 Decision 7), through `bestEffortSync` into a local list, which Decision 5 keeps: an unreadable entry is a side failure its rejection names. |
| `hook/steering.ts:405` `pendingNames` | (b) + (a) | A missing inbox has no entries; any other failure of the listing goes to the walk's caller instead of reading as no entries. |
| `hook/steering.ts:428` `recoverClaim` | (b) + (c) | `missingPath` is a claim another walk recovered first; any other failure goes to `settle`, which keeps it as the entry's side failure (`steer claim recovery`). |
| `hook/finish.ts:47` result write | (c) | Decision 1: the job's side failure in its record and log; the session ends in a `finally`. |
| `src/job/wake-delivery.ts:129` `claimDelivery`, the claim | (b) + (a) | `newClaim`: `EEXIST` is a claim another process took; any other failure goes to the caller, where it is the job's damage (`undamaged`). |
| `src/job/wake-delivery.ts:135` duplicate's log line | (c) | The released claim is the durable fact; `callbacks.failures`. |
| `src/job/wake-delivery.ts:170` `.then(accept, reject)` | (c) | No one awaits it: `bestEffort(callbacks.failures)` around `acceptOnce`, which spends the attempt on a rejection, as before, and keeps the rejection's error as the wake's side failure. |
| `src/job/wake-delivery.ts:175` `send` that throws | (c) | The wake's side failure, and the attempt spent (`reject`), as before. |
| `src/job/wake-delivery.ts:200` `recoverClaim` | (b) + (a) | `missingPath` is a claim another coordinator recovered first; any other failure goes to the caller. |
| `src/job/wake-delivery.ts:208` `refreshClaim` | (b) + (a) | `missingPath` is a claim confirmed or recovered since; the hook keeps any other as the wake's side failure. |
| `src/job/wake-delivery.ts:249` attempt's log line | (c) | The counted allowance and the claim are the durable facts; `failures` (a required parameter of `recordUnconfirmed`). |
| `src/job/wake-delivery.ts:253` `recordUnconfirmed` catch-all | (b) + (a) | `markOnce`: `EEXIST` (counted or blocked by another process) or `missingPath` (claim gone) counts nothing; any other failure goes to the caller, which the hook wraps (`countUnconfirmed`). |
| `src/job/wake-delivery.ts:282` `confirmClaim` | (b) + (a) | `missingPath` is a claim confirmed or recovered first; the hook keeps any other as the wake's side failure. |
| `src/job/wake-delivery.ts:326` `claimMarker` | (b) + (a) | `EEXIST` is a marker another process wrote; any other failure goes to the caller, which runs inside `undamaged`. |
| `src/job/wake-delivery.ts:356` `enrollLegacyRunning` | (b) + (a) | `EEXIST` is a ready mark another coordinator wrote; any other failure goes to the caller, which runs inside `undamaged`. |

No side channel's failure ends a hook's main path: every (c) site returns undefined to a caller that goes on. Moved
onto best effort are only the steps Decision 3 (2) names (the sweep and the start chain, the promises no one awaits),
`undamaged` (Change 2), `registerProject` (Change 4), the steering timer's walk, which has no caller either, and a
steering walk's step after a hand-over (Decision 4).

## Tests written first

Each was written and run at `0caa3a6f`'s code before the change (`node --test`, without the gate's `TMPDIR`):

- `node --test test/side.test.ts` → exit 1: `SyntaxError: The requested module '../src/side.ts' does not provide an
  export named 'bestEffortSync'`.
- `node --test --test-name-pattern="handler scan" test/structure.test.ts` → exit 1: the `EEXIST` forms counted 1
  each (expected 0), and the exclusion test found `[2, 3]` (expected `[3]`, `bestEffortSync` counted).
- `node --test --test-name-pattern="cannot be written keeps" test/hook/finish.test.ts` → exit 1: `channels: []`,
  `log: []` (expected `["result"]` and one `result: E…` line); answer `done` and one shutdown held already.
- `node --test --test-name-pattern="move to steer/rejected fails" test/hook/steering.test.ts` → exit 1:
  `{ delivered: 0, names: [], inbox: ["0001", "0002"], failures: [], log: 0 }` (expected `{ delivered: 1, names:
  ["0002"], inbox: ["0001"], failures: ["steer rejection"], log: 1 }`).
- `node --test --test-name-pattern="log line cannot be written" test/job/wake-delivery.test.ts` → exit 1:
  `[false, "1\n", []]` (expected `[false, "1\n", ["wake log"]]`).
- `node --test --test-name-pattern="EACCES on a finished job" test/hook/wake.test.ts` → exit 1 after 60 s: `the
  other job's wake and the note of the first: not within 60 s`.
- `node --test --test-name-pattern="cannot read starts the hook" test/hook/wake.test.ts` → exit 1: `Error: EACCES:
  permission denied, watch '…/.limen/jobs/2026-12-16-unreadable-0044'` from `watchJobs` (`hook/wake.ts:490`).
- `node --test --test-name-pattern="seat registry the session" test/hook/wake.test.ts` → exit 1: refusals `[]`
  (expected one of this process naming the registry).

Fix round 1, each run at the round's start (the working tree of `R-234.r1.diff`) before its fix:

- `node --test --test-name-pattern="log that cannot be appended keeps" test/hook/steering.test.ts` → exit 1 (Decision
  4): `[Error: EISDIR: illegal operation on a directory, open '…/.limen/jobs/2026-12-02-steer-1a2b3c4d/log']` from the
  first tool result: the handler wrote the receipt's failure after the walk had handed the entry over, and the throw
  dropped the patch. At `0caa3a6f` the walk's catch-all returns the patch and the next tool result hands the second
  entry over, so `assert.rejects` fails there instead.
- `node --test --test-name-pattern="migration check" test/job/record.test.ts` → exit 1 (Decision 5): `SyntaxError: The
  requested module '../../src/job/record.ts' does not provide an export named 'migrationRefusalSync'`.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-234.fails` →
exit 0: the new and changed test files run against `0caa3a6f`'s code, and `test/hook/finish.test.ts`,
`test/hook/steering.test.ts`, `test/hook/wake.test.ts`, `test/job/wake-delivery.test.ts`, `test/side.test.ts` and
`test/structure.test.ts` fail there (219 tests, 210 pass, 9 fail). The failing tests:

```
✖ a finish call whose result cannot be written keeps the failure in the job's record and log, and still ends the session (35.948861ms)
✖ a rejected entry whose move to steer/rejected fails is the job's side failure once, and the next entry ends the tool result (47.281416ms)
✖ an EACCES on a finished job's result: the next job's wake still comes, and the hook names the first in the chat and in limen status (60152.640181ms)
✖ a jobs folder holding a folder the hook cannot read starts the hook, which names its watcher's failure, and a finished job's wake comes (211.606214ms)
✖ a seat registry the session's start cannot write keeps the failure in its process's refusal file, which limen status lists (166.051876ms)
✖ an unconfirmed attempt whose log line cannot be written is counted, and the log's failure reaches the sink (11.419333ms)
✖ after two unsuccessful attempts the claim stays blocked for a human and no listener retries it (44.94728ms)
✖ test/side.test.ts (131.93205ms)
✖ T-01: the handlers in src/, hook/, bin/ and seat/ that can end without a throw are, file by file, the baseline's (391.572734ms)
```

"after two unsuccessful attempts the claim stays blocked for a human and no listener retries it" is an existing
test whose call changed (`recoverClaims(dir, UNWATCHED)`): it fails at `0caa3a6f` for that call, not for a mechanism
(review round 1, note 3). The scan's failure at `0caa3a6f` lists the four files' handlers against a baseline of 0: `hook/finish.ts` 1,
`hook/steering.ts` 8, `hook/wake.ts` 20, `src/job/wake-delivery.ts` 11.

After fix round 1 the main session ran it again, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-234.r2.fails` → exit 0: `test/job/record.test.ts` joins the failing files (221 tests,
209 pass, 12 fail). The three new failures: "a job's log that cannot be appended keeps the handed entry in the tool
result, and the next tool result throws before it hands over another" (`Missing expected rejection`, expected
`EISDIR`: at `0caa3a6f` the second entry is handed over), `test/job/record.test.ts` (the import of
`migrationRefusalSync`), and "T-25: the readers of job folders and of the job archive list them only through
src/job/record.ts" (`hook/wake.ts: migrationRefusalSync`). "The migration check throws a failure of the listing other than a
missing jobs folder" fails there only for its import (review round 2, note 3): `jobFolderNamesSync` already threw.

## Proof

Run at the end of fix round 1, from the repository root (D-161 (a): no full gate), the tests with `TMPDIR` set to a
private folder (mode 0700) outside the repository, as the gate's is:

- AC-1: `node --test test/hook/wake.test.ts test/hook/steering.test.ts test/hook/finish.test.ts
  test/job/wake-delivery.test.ts` → exit 0, 114 tests, 114 pass.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0, 141 tests, 141 pass.
- AC-3: `git grep -n -e 'catch {' -- hook/wake.ts hook/steering.ts hook/finish.ts src/job/wake-delivery.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src hook test` → exit 0 (451 files).
- The other users of `src/side.ts`, of the steering hook and of the record module's listing: `node --test
  test/side.test.ts test/job/record.test.ts test/cli/steer.test.ts test/hook/group-peer.test.ts
  test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts test/runtime/pi-api.test.ts test/runtime/hook-set.test.ts
  test/cli/migrate.test.ts test/project/project-wake.test.ts test/job/criteria-runs.test.ts test/job/finalize.test.ts
  test/runtime/wrapper.test.ts test/hook/communication.test.ts` → exit 0, 536 tests, 536 pass.
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- Repeats (round 0): the three new wake tests 5 times each, 15 of 15 pass; the changed start-failure test (Deviation
  4) 15 times, 15 of 15 pass.

## Deviations

1. **`src/job/criteria-runs.ts:143`** (outside the four files): its sink that names the parent now returns the inner
   sink's `add` (`return failures.add(…)`). Decision 1 makes `add` able to return a promise, and Biome's
   `noFloatingPromises` refuses an `add` result left unawaited; returning it lets `bestEffort` await it.
2. **Eight other baselines of `THROWLESS_HANDLERS` fell** by the nine handlers the scan's `EEXIST` condition (Decision
   3 (3)) no longer counts, each an explicit `EEXIST` of an exclusive create, the others rethrown (each checked in
   `## Fix round 1`, Decision 6):
   `seat/engine-setup.ts:739` (3 → 2), `seat/github-setup.ts:633` (2 → 1), `seat/main-watch.ts:865` (4 → 3),
   `src/job/steer-inbox.ts:62` (2 → 1), `src/lock.ts:364` (2 → 1), `src/project/check-records.ts:259` (1 → gone),
   `src/research/runs.ts:330`, `:492` (2 → gone), `src/runtime/sweeping.ts:559` (8 → 7). None rose.
3. **Two tests of R-235 in `test/side.test.ts`** give their sinks block bodies: an `add` that returns `push`'s
   number no longer fits `void | Promise<void>` (tsc).
4. **The test "a coordinator's start of deliveries that fails keeps the failure in its process's refusal file, which
   limen status lists"** (`test/hook/wake.test.ts`, R-132): its older Limen's folder now also fails the sweep and its
   status line, which N8 names, and the refusal file keeps the process's latest entry (Decision 1), so the test failed
   2 of 6 runs after the change. It now waits for the start's note, as before, and asserts that the refusal file names
   the older Limen's folder, from whichever of the three failures came last.
5. **No failing-before test for `observeAdvisories`** (Change 5's "a damaged job seen first by `observeAdvisories`").
   At `0caa3a6f` it runs only in a session's first sweep, which runs inside `session_start` before the registration
   is read, so `observe` returns at `!hook.coordinator` and nothing in it can throw; no test can make it fail at that
   commit. Its call now stands inside `undamaged` (open point 1).
6. **The steering handlers became asynchronous** (`session_start`, `tool_result`, `turn_end`, `agent_before_settle`,
   `session_shutdown`) to await the write of the kept side failures, "the hook's next asynchronous step" of Decision 3
   (1). Each walk stays synchronous, so no Pi event or timer runs inside one; Pi awaits each handler
   (`core/extensions/runner.js:915` of the vendor copy for `tool_result`).
7. **`JOB_FOLDER_READERS`** (`test/structure.test.ts`, round 1): the wake hook's entry lists `migrationRefusalSync`
   beside `jobFoldersSync`, since the hook now reads its project's job folders through it too (Decision 5), and the
   scan checks that each listing it names comes from the record module.

## Failures that now surface (open point 11)

Each passed silently at `0caa3a6f`, or ended a sweep or walk with no trace:

- The wake hook: any failure of one job's files other than `BAD_DATA` (`EACCES` on `record.json`, `result`,
  `progress.json` or a `notify/` folder; a claim, marker, ready mark, heartbeat or receipt that cannot be written) is
  that job's damage or its wake's side failure, in the chat and the refusal file, or the job's record and log.
- A listing of `.limen/jobs` that fails in a sweep (a folder of an older Limen that appears during a session,
  `EACCES` on the folder) is named as the sweep's failure, and its status line's.
- The seat's registry of projects that cannot be written (`REGISTRY_ACL`, `EACCES`, `EISDIR`).
- A recursive watch that fails below `.limen/jobs` (named; before, `session_start` threw); a jobs folder the hook
  cannot make, and a listing of it that fails at the session's start, now throw to Pi (before, the hook started
  nothing, or went on).
- The status line, the chat, the `.limen/log` note, the `last-sweep` stamp, a Herdr call that cannot start, git's
  answer of the landed branches, and a project's wakes folder, wake or log that fails other than `BAD_DATA`.
- A rejected wake injection now also keeps the rejection's message as the wake's side failure.
- Steering: inbox folders or a ready mark that cannot be made (`session_start` throws), an inbox listing that fails
  other than a missing inbox, and a move to `steer/rejected/`, a claim, a hand-over, a receipt, a claim's recovery or a
  watcher that fails, each the job's side failure.
- `finish`: a result that cannot be written is the job's side failure.

## Unmeasured

- How many of these failures surface on the seat, and how often (open point 11): unmeasured; no metric of `plan.md` →
  `## Measurement` counts them.

## Open points

1. `observeAdvisories` never reaches `observe` with the coordinator's registration read (Deviation 5): the first
   sweep consumes `initialSweep` before `startDeliveries` sets `hook.coordinator`, so an advisory set before a
   session is heard only through `observeEach`, as every running job's is. Whether it should run after the start of
   deliveries is a change of when a wake goes, outside this ticket.
2. The refusal file keeps one entry per process (Decision 1): with the sweep's failures now named, a start's failure
   can be overwritten by a later failure of the same cause (Deviation 4), which Decision 1's "Revisit when" watches.
3. A steering failure whose write fails is written again at each next event (Decision 4), and `recordSideFailure`
   (`src/job/record.ts`) writes the record before the log line: with a log that cannot be appended, each retry adds the
   entry to the record's `sideFailures` once more before it throws (observed: two failed retries and one that passed
   left three `steer receipt` entries). Options: (a) keep it, since each copy is a failed write Pi named; (b)
   `recordSideFailure` appends the log line first, so a failed log adds nothing to the record and a retry after a
   failed record write adds only a log line (a change of `src/job/record.ts` that `hook/communication.ts` and the
   wake hook share, outside this ticket). Recommendation: (b), in R-238 or a ticket of its own, since the record is
   what `limen show` lists. Moved to `## Tickets` → the note of R-238 of review round 2 (D-092), with that round's
   notes 1 and 2.
