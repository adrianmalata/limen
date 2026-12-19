<!-- PL: Wynik R-266 (szkic implementera z nocy 18/19.12, przy 1767d6b5): oczekiwanie locka, zamykanie starych kart Herdr i
jego ponowienie, oczekiwanie steera na znacznik gotowości, czekanie `group stop` na członka i wywołanie Herdr w hooku chodzą
na zegarze; LIMEN_LOCK_WAIT_MS i LIMEN_LEFTOVER_TABS_MS są nazwami usuniętymi, a testy przesuwają zegar po znaku uzbrojenia
limitu. Skan w test/structure.test.ts trzyma klasę „test czeka na skrócony limit” na zerze. Bramka sesji głównej 19.12
4614/4614, fails-before exit 0, recenzja PASS w rundzie 1. -->

# R-266 outcome

## What was done

1. **M1, the lock's wait** (`src/lock.ts`). The 60 s bound is a timer on the process's clock (`boundOn`, below),
   armed when a call first finds the lock busy, so a call that takes its lock at once arms no timer and reads no
   clock. `acquire` and `waitWhileHeld` ask the bound between their attempts, and cancel it on every way out; the
   25 ms re-read of the lock stays real time (Change 1). A clock that fails ends the wait with the clock's named
   failure. `LockOptions.clock` lets an in-process test hand a manual clock; Limen's callers never pass it.
2. **M2 and M3, the close of leftover tabs and its retry** (`src/integrations/herdr.ts`). The daily close's 60 s
   deadline is read on the process's clock (`closeLeftoverTabs(root, clock = processClock())`). Each Herdr call of a
   close (`tab get`, `tab close`) is now `closeCall`: an `execFile` beside the caller, with Node's own 10 s
   `TAB_CALL_MS` kept as it was, and the time left to the deadline as a clock timer armed before the call starts, which
   ends the call with SIGTERM, as the call's own bound does (deviation 3). The one retry waits `clock.sleep(1 s)`. The
   close of one job's tabs (`closeJobTabs`, land, ticket done, abandon, the detached closer) has no deadline, arms no
   timer and never reads its clock but for the retry's wait. `herdrAnswer`'s reading of a call's outcome is
   `answerOf`, which both kinds of call share.
3. **M4, a steer's wait for the ready mark** (`src/job/steer-delivery.ts`): `heldWithin(processClock(), 2 s, 20 ms,
   …)`; the 20 ms poll stays real time.
4. **M5, `group stop`'s wait for each member** (`src/job/group-control.ts`): `heldWithin(clock, 6 s, 100 ms, …)` with
   `stopMemberJob(..., clock = processClock())`; a clock that fails is the member's failure, of its cause's class.
5. **M6, the hook's Herdr call** (`hook/wake.ts`, Change 2): `limenWake(pi, clock = systemClock)`; each call is an
   `execFile` with no `timeout` option and a 2 s timer on the hook's clock that sends SIGKILL, as Node's timeout did.
   A clock that fails kills the call at once and is the process's side failure (`keptSink`), which the refusal file
   names. Pi calls an extension's factory with `pi` alone (the local vendor copy of Pi 1.5.1,
   `dist/core/extensions/loader.js:523`, `await factory(load.api)`), so on the seat the hook runs on the system clock.
6. **The clock module** (`src/clock.ts`). `boundOn(clock, ms)` is a bound a wait asks between its own steps; `heldWithin`
   is built on it, as the lock's wait is (T-25). A file clock leaves a sign of each timer it arms: the line `<ms>` in
   the file named by the process's pid in the folder `armed` beside the clock's file (`armedFolder`, `signArmed`), the
   cross-process form of the manual clock's `armed`, as `LIMEN_LOCK_WAITERS` is of a lock's `busy` pause (deviation
   1). A sign that cannot be written fails its timer, named, as an arming that cannot read does.
7. **The knobs** (`src/config.ts`): `LIMEN_LOCK_WAIT_MS` and `LIMEN_LEFTOVER_TABS_MS` are `removed`, each with the
   replacement "the tests' clock, LIMEN_CLOCK, which a test moves past …", so `limen status` names them where an
   environment still sets them. `LIMEN_CLOCK`'s text names the folder of its signs. `test/config.test.ts` lists both
   under `removed` with their replacement's pattern (R-264 Decision 4).
8. **Decision 2.**
   - (a) The two `[timeout: 1m]` tests of `test/job/criteria-runs.test.ts` also assert that the Check ran less than
     the minute the test moves the clock past (`result.ms < MINUTE_MS`).
   - (b) `READ_WAITS` no longer lists `src/clock.ts`. The read walk counts the clock module's timers where a module
     reaches them: an import of `heldWithin` or `boundOn` (`CLOCK_WAITS`), and any `.sleep` or `.after` named on a value
     (`CLOCK_TIMERS`); it no longer counts the module's own timers. So a read command that reaches the module for a
     clock's `now`, as `limen seat queue` does, reaches no wait there, and one that reaches `sleep`, `after`,
     `heldWithin` or `boundOn` is a finding. A test holds every export of the module sorted into `CLOCK_WAITS` or
     `CLOCK_READS`, so a new export is sorted before the walk trusts it. Two fixture tests show the counted and the
     skipped forms. The entries of `src/lock.ts` and `src/integrations/herdr.ts` name their bounds on the clock.
   - (c) `queueReport` (`src/runtime/queue-report.ts`) reads `clock.now()` after `readLoad()`, and once for its settle
     and its waits, as the code before R-265 read the machine's time after the sample.
9. **The tests** (Change 3). A plant test moves the project's clock only once the run armed the limit, by its sign
   (`armedOn`, `pastArmedLimit` in `test/test-project.ts`, which also gives whether the run armed it, and every such
   test asserts that). In-process tests hand a manual clock, whose `armed(ms)` now waits for a timer of those
   milliseconds (`test/manual-clock.ts`).
   - M1, `LOCK_TIMEOUT`: `test/lock.test.ts` (the live owner, the older Limen's holder file, `waitWhileHeld`) on a manual
     clock moved by the `busy` pauses to the bound's last millisecond, then past it; a third pause fails the call at
     once, so no wait is real. New: "a wait on a live owner whose clock fails ends with the clock's failure". Plant:
     `test/cli/land.test.ts` (2), `test/cli/ticket.test.ts` (2), `test/cli/decide.test.ts`, `test/cli/github.test.ts`
     (disconnect, resolve, work, work run again) through `pastArmedLimit(..., LOCK_WAIT_MS)`.
   - M2: `test/integrations/herdr.test.ts` (the hung Herdr, in-process, with the call's timer still pending at 59 999
     ms and gone at 60 000 ms) and `test/cli/seat-sweep.test.ts` (the hung Herdr, plant). New: "on a Herdr that hangs, a
     close whose clock fails ends the call in flight at once, and its line names the clock's failure".
   - M3: the three in-process tests that met a refused close waited the real 1 s retry: `herdr.test.ts` "a leftover tab
     that does not close after one retry …" (the ticket's), "each line of a leftover tab that stays open …" and "the
     close of one job's tabs names a tab that does not close …" (deviation 4). Each waits for the retry's 1 s timer,
     asserts it, and moves the clock past it.
   - M4: `test/cli/steer.test.ts` STEER_NOT_READY. M5: `test/cli/group.test.ts` GROUP_STOP_INCOMPLETE (exit 3).
   - M6: `test/hook/wake.test.ts` "the hook's shutdown settles within its Herdr calls' bound …" hands the hook a manual
     clock and moves it to the bound's last millisecond, then past it, once the shutdown started its release of the
     pane. New: "a Herdr call of the hook whose clock fails is killed at once, and the refusal file names the clock's
     failure".
   - Decision 2 (c): `test/runtime/queue-report.test.ts` "seat queue reads its clock's time after its sample of the
     load …", whose clock turns the reading closed when its time is read.
   - New in `test/clock.test.ts`: the sign of a file clock's timers, and `boundOn` (passed, failed, cancelled).
10. **The guards** (Change 3: "keeps a guard that fails without a real wait"). Each test that set
    `LIMEN_LOCK_WAIT_MS` only so that a wrong wait failed at once keeps such a guard:
    - The plant runs `test/cli/continue.test.ts` and `test/cli/spawn.test.ts` (BAD_DATA before the jobs lock),
      `test/cli/seat-sweep.test.ts` (the daily retire and prune past a held lock) run with `clockless(p)`: a clock file
      that does not exist, so a wait that the run would arm fails at once with the clock's BAD_DATA, where on the
      project's frozen clock it would hold the test, which holds the lock, until its timeout.
    - The in-process `test/runtime/coordinator-registration.test.ts`, `test/runtime/pruning.test.ts` (3) and
      `test/hook/group-peer.test.ts` set the same through `withoutClock` (`test/environment.ts`).
    - `test/lock.test.ts` "a claim on a dead lock whose taker died …" passes `NO_WAIT`, a `busy` pause that fails the
      call at once.
11. **The scan of the class** (Change 4, `test/structure.test.ts`): "T-31: no file of test/ gives one of Limen's time
    limits a value below its default or names a knob the tests' clock replaced, but the listed places". It counts a
    name of `CLOCK_KNOBS` (the four knobs the clock replaced) wherever a test names it, and a value above zero and below
    its default (the limit registry's) given to `timeout`, `toolStall`, `prepare`, `diagnoseAfter`, `failAfter` or
    `settle`, as a property in code or as a field of a JSON text, and a Check's `[timeout: <n>m]` below its 30 minutes.
    The polls' knobs and `LIMEN_REAP_CONFIRM_MS` are not counted. `SHORTENED_EXCEPTIONS` is final: 12 files, 22
    top-level statements, each file with its reason, and a statement with no site fails the test. A fixture test shows
    one site of each kind counted and the skipped forms (a poll's knob, a zero settle, values at or above the default,
    a Check's limit of 30 minutes, a text that is no duration); a test holds `CLOCK_KNOBS` equal to the registry's
    removed names whose replacement is the clock.

## Fails before

The main session's run (protocol step 4, D-146 (7)), by day after the night's `cannot-wait`: `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-266.fails` → exit 0 at `6a45e200` with this
ticket's tests: tests 180, pass 158, fail 22, in 20 files. Eighteen of them fail as whole files at load (18 import
errors: the changed helpers `test/test-project.ts`, `test/manual-clock.ts` and `test/environment.ts` import exports
`6a45e200`'s `src/` lacks): `test/cli/continue.test.ts`, `decide`, `github`, `group`, `land`, `seat-sweep`, `spawn`,
`steer`, `ticket`, `test/clock.test.ts`, `test/hook/group-peer.test.ts`, `test/hook/wake.test.ts`,
`test/integrations/herdr.test.ts`, `test/job/criteria-runs.test.ts`, `test/lock.test.ts`,
`test/runtime/coordinator-registration.test.ts`, `test/runtime/pruning.test.ts` and `test/runtime/queue-report.test.ts`;
so this run shows nothing about their tests, and the implementer's in-tree runs below are the proof of AC-7 (D-276
(4)). Four tests fail on their own: "the registry holds every name of R-015's inventory with the kind it gives, and no
other name", "T-25: every primitive of the write exception list keeps a call in its file and function", "every export
of the clock module is a wait the read walk counts where a module imports it, or a clock or its reading, which waits
for nothing" and "the knobs the scan of shortened limits counts are the registry's removed names whose replacement is
the tests' clock".

The implementer's in-tree runs (D-276 (4)): the rewritten tests in place, and `src/lock.ts`, `src/config.ts`,
`src/integrations/herdr.ts`, `src/job/steer-delivery.ts`, `src/job/group-control.ts`, `hook/wake.ts` and
`src/runtime/queue-report.ts` at 1767d6b5 (written from `git show 1767d6b5:<path>`, then this change's files written
back; `git diff --stat` and `npx tsc --noEmit` after it showed the change whole). `src/clock.ts` kept this change's
`boundOn` and sign, which the tests' helpers import (`test/test-project.ts`, `test/clock.test.ts`); at 1767d6b5 no
limit of these seven files arms a timer on any clock, so the sign never appears. Outputs in
`node_modules/.rebuild-review/R-266-before-*.out`.

- In-process (`R-266-before-inprocess.out`): `node --test --test-timeout=30000 --test-reporter=spec
  --test-name-pattern <13 titles> test/lock.test.ts test/integrations/herdr.test.ts test/runtime/queue-report.test.ts
  test/config.test.ts test/hook/wake.test.ts` → exit 1, tests 13, pass 3, fail 9, cancelled 1.
  - The three `LOCK_TIMEOUT` tests of `test/lock.test.ts`: "Error: the wait went on past its bound of 60000 ms on the
    test's clock" (the start commit's bound is 60 s of real time).
  - "a wait on a live owner whose clock fails …": "test timed out after 30000ms".
  - The retry tests: `+ []` against `- [1000]` (no timer on the clock; the real 1 s passed).
  - The hung Herdr: after 30 s, `+ 3` lines, each "herdr tab get failed (spawnSync … ETIMEDOUT)", against the bound's
    one line; `+ [], []` against `- [60000], [60000]`.
  - The hook's shutdown: `+ armed: false` `- armed: true`.
  - The queue report: `+ 'start gate closed: …'` `- 'start gate open: …'` (the time was read before the sample).
  - The registry: `+ LIMEN_LOCK_WAIT_MS: 'test'`, `+ LIMEN_LEFTOVER_TABS_MS: 'test'` against `'removed'`.
  - Passed: "each line of a leftover tab that stays open …" (it asserted only the lines, which the real 1 s retry
    gives; it asserts the retry's timer since, and failed in the plant run below), "each removed name names the place
    that replaces it" (not a test of a limit) and the `NO_WAIT` guard of the claim (the start commit's code is right).
- Plant (`R-266-before-plant.out`): `node --test --test-timeout=45000 --test-concurrency=4 --test-reporter=spec
  --test-name-pattern <14 titles> test/cli/land.test.ts test/cli/ticket.test.ts test/cli/decide.test.ts
  test/cli/github.test.ts test/cli/seat-sweep.test.ts test/cli/steer.test.ts test/cli/group.test.ts
  test/integrations/herdr.test.ts` → exit 1, tests 14, pass 0, fail 5, cancelled 9.
  - The nine plant `LOCK_TIMEOUT` and lock tests: "test timed out after 45000ms" (the real 60 s bound).
  - STEER_NOT_READY (3.1 s), GROUP_STOP_INCOMPLETE (8.1 s) and the sweep's hung Herdr (21.1 s): `+ false` `- true`, the
    run armed no timer on the project's clock and ended by the real limit.
  - "each line of a leftover tab that stays open …": `+ []` against `- [1000]`.
  - The in-process hung Herdr, which the name pattern took too: failed again after 30 s, as above.
- The clock's failure paths of M2 and M6 (`R-266-before-clock-failures.out`, `R-266-before-close-clock.out`; the
  first with `hook/wake.ts` at 1767d6b5, the second with `src/integrations/herdr.ts` and `src/config.ts` at 1767d6b5):
  both exit 1. The hook's: "ENOENT: … scandir '…/.limen/refusals'" (nothing kept). The close's: after 10 s, "herdr tab
  get failed (spawnSync … ETIMEDOUT)" against "(the clock of the close's bound failed: the tests' manual clock
  stopped)".
- `test/clock.test.ts` with `src/clock.ts` at 1767d6b5 (`R-266-before-clock.out`): exit 1, "SyntaxError: The requested
  module '../src/clock.ts' does not provide an export named 'boundOn'" (the file does not load, as R-257's and R-264's
  new modules did not).
- **The scan at the start commit** (`R-266-before-scan.out`): the 13 test files that set a knob at 1767d6b5 written
  from `git show`, this change's `test/structure.test.ts`, and `src/config.ts` at 1767d6b5. `node --test
  --test-reporter=spec --test-name-pattern "shortened limits|gives one of Limen's time limits" test/structure.test.ts`
  → exit 1, tests 3, pass 1 (the fixture), fail 2: the scan lists 22 sites, each "names LIMEN_LOCK_WAIT_MS" or "names
  LIMEN_LEFTOVER_TABS_MS, which the tests' clock replaced", in 12 of the 13 files (`test/config.test.ts`'s are listed
  exceptions); the registry test fails since the start commit's registry has not removed the two names.
- **Decision 2 (a)** (`R-266-before-minute.out`): `timeLimit` of `src/job/criteria-runs.ts` changed to arm on
  `systemClock`, a Check's limit back on the machine's time (then `git show 1767d6b5:src/job/criteria-runs.ts` written
  back; `git status` shows no change to it). `node --test --test-timeout=180000 --test-name-pattern "outlives its time
  limit|grace's clock fails" test/job/criteria-runs.test.ts` → exit 1, tests 2, fail 2, each only on `withinTheMinute:
  false`: "the Check ran 60049 ms", "the Check ran 60056 ms". Under the gate's 180 s timeout they no longer pass.
- **A guard** (`R-266-guard-mutation.out`): the daily retire changed to wait for a job's lock (`mode: "wait"` at
  `src/runtime/retiring.ts:148`, then written back from `git show`; `git status` shows no change to it). The retire
  guard of `test/cli/seat-sweep.test.ts` → exit 1 in 1.1 s: "(daily retire): …/no-clock/now: ENOENT … (BAD_DATA)".
  Without the guard the run would wait on the frozen clock, with the test holding the lock, until the test's timeout.

The main session's `fails-before.mjs` copies the new and changed test files over 1767d6b5, whose `src/clock.ts` has no
`armedFolder`, so every test file that imports `test/test-project.ts` fails to load there; the runs above are the
mechanism's proof (D-276 (4)).

## Proof

Run from the repository root with the system's temporary folder (a `TMPDIR` of the gate's own was not allowed in this
session); the full gate and `fails-before.mjs` are the main session's (D-161 (a)). Outputs in
`node_modules/.rebuild-review/R-266-*.out`.

- AC-1: `node --test --test-timeout=180000 --test-reporter=spec test/lock.test.ts test/integrations/herdr.test.ts
  test/cli/seat-sweep.test.ts test/cli/steer.test.ts test/cli/group.test.ts test/hook/wake.test.ts
  test/cli/github.test.ts test/config.test.ts` → exit 0, tests 435, pass 435 (`R-266-final-ac1.out`, 346 s). After
  it the two clock-failure tests of M2 and M6 were added: `node --test --test-timeout=180000
  test/integrations/herdr.test.ts test/hook/wake.test.ts` → exit 0, tests 93, pass 93.
- AC-2: `git grep -n -E 'LIMEN_(LOCK_WAIT|LEFTOVER_TABS)_MS' -- test ':!test/config.test.ts'` → exit 1 (no match).
- AC-3: `git grep -n -F 'timeout: 2_000' -- hook` → exit 1 (no match).
- AC-4: `node --test test/structure.test.ts` → exit 0, tests 130, pass 130.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src hook test` → exit 0, 457 files.
- The other changed and neighbouring files: `node --test --test-timeout=180000 test/structure.test.ts
  test/clock.test.ts test/runtime/queue-report.test.ts test/runtime/coordinator-registration.test.ts
  test/runtime/pruning.test.ts test/hook/group-peer.test.ts test/job/criteria-runs.test.ts
  test/job/group-control.test.ts test/cli/seat-queue.test.ts test/test-project.test.ts test/cli/decide.test.ts
  test/job/spawning.test.ts test/runtime/reap.test.ts` → exit 0, tests 327, pass 327 (`R-266-final-more.out`);
  `node --test --test-timeout=180000 --test-concurrency=4 test/cli/land.test.ts test/cli/ticket.test.ts
  test/cli/continue.test.ts test/cli/spawn.test.ts test/cli/abandon.test.ts test/cli/stop.test.ts` → exit 0, tests
  518, pass 518 (`R-266-final-cli.out`).
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors", before this file and with it (1103 PL summaries).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files.

AC-7 (judgment):
- **Each rewritten test fails at the start commit** (Fails before), with its knob or real wait gone, but the two that
  only change a guard's form and hold right code at both commits: the claim's `NO_WAIT` and the `clockless` and
  `withoutClock` guards; the retire's mutation run shows that such a guard fails at once on a wrong wait.
- **The scan counts each kind in its fixture and holds zero on the tree**: the fixture's nine sites (a knob, each of the
  six fields in code, a field in a JSON text, a Check's limit) and its skipped forms; the tree passes with its 22
  listed statements, none unused. It fails at the start commit's tests (22 sites).
- **A limit fires only after the test's move passes it.** The in-process tests show each bound pending at its last
  millisecond (the lock, the close, the hook) and the retry's timer before the move; the plant tests move the project's
  clock only after the run's sign of the timer and assert it.
- **No test of this ticket sleeps or retries.** They wait on file events (`until`, `within`), a run's end and the
  manual clock's `armed`; T-31's scan of real waiting passes. Durations after the change (`R-266-final-*.out`): the
  plant lock tests 1.4 to 7.8 s (land and ticket done do the rest of their work too), STEER_NOT_READY 2.0 s, the group
  stop 2.6 s, the sweep's hung Herdr 1.9 s, the in-process lock tests 0.06 to 0.27 s, the hung Herdr in-process 0.07
  s, the retry tests 0.23 to 0.34 s, the hook's shutdown 1.1 s.

## Unmeasured

- `unmeasured` (M-10): the waiting this ticket removes from the suite (about 18 tests and 13 s by the inventory's
  estimate, and the three retry tests); M-10, the gate's run time at the stage's close, is the measure.

## Deviations from the ticket

1. **The file clock's sign of an armed timer** (`src/clock.ts`, `test/test-project.ts`'s `armedOn` and
   `pastArmedLimit`, a `WRITE_EXCEPTIONS` entry for its append, `LIMEN_CLOCK`'s text). The project's clock stands, so a
   move made before a run arms its limit only pushes the limit's deadline on; the steer and the group stop leave no
   other sign between their arming and their end (their output is held to the end, `src/main.ts`). The lock's tests
   could have used `LIMEN_LOCK_WAITERS`; they use the one sign too.
2. **`boundOn` in `src/clock.ts`**, which `heldWithin` and the lock's wait share (T-25), and **`LockOptions.clock`** for
   in-process tests.
3. **A close's Herdr calls run beside the caller** (`closeCall`): a clock cannot end a synchronous `spawnSync`, whose
   timer lies inside Node (inventory §8 10), so a hung Herdr's call had to end on a clock timer for the bound to pass
   with no real wait. `TAB_CALL_MS` stays Node's own 10 s (Out of scope: "Herdr's tab call").
4. **Three herdr tests beside the ticket's**: the retry's real 1 s was also waited by "each line of a leftover tab that
   stays open …" and "the close of one job's tabs names a tab that does not close …"; on the clock they would wait for
   ever, so they move it too.
5. **The scan's rules**: a value counts when it is above zero and below its default, for every limit, as Decision 1
   says for the settle (every other limit refuses a zero, and a text that is no duration, and keeps its default), and a
   Check's `[timeout: …]` counts only in its accepted form, whole minutes; the group's `--timeout` flag is not on the
   ticket's list and is not counted. `CLOCK_KNOBS` is a literal list held equal to the registry's removed names by a
   test, so the scan fails at the start commit, whose registry had not removed the two names. The exceptions are by
   top-level statement, grouped by file with one reason each.
6. **Decision 2 (b) leaves no exception for the clock module**: the walk does not count the module's own timers and
   counts their uses at the module that reaches them, so a read of `now` is no wait and needs no entry.
7. **`pastArmedLimit` gives whether the run armed its limit**, which each plant test asserts: without it the steer's 2 s
   and the group stop's 6 s pass in real time within the test's bound at the start commit, and the tests would pass
   there too (R-264's deviation 4).
8. **`hook/wake.ts` takes a second parameter** (`clock`), which Pi does not pass (item 5).
9. **New tests of the clock's failure path** at the lock, the close and the hook, as R-264 Decision 5 (c) asked for its
   sites; the steer's and the group stop's go through `heldWithin`, whose failure path R-264 tested.

## Open points

1. **`child_process` `timeout` options** (Out of scope, inventory §8 10), whose timers no clock reaches:
   `seat/sweep-units.ts:66`; `src/integrations/github-claims.ts:631`, `:810`; `src/integrations/github-coordinator.ts:24`;
   `src/integrations/github-doctor.ts:104`, `:189`, `:279`; `src/integrations/herdr.ts:301` (the seat notice, 2 s),
   `:507` (`TAB_CALL_MS`, 10 s), `:645` (the advisory rename, 2 s); `src/platform/linux.ts:234`, `:408`, `:434`,
   `:716`, `:752`, `:763`; `src/platform/requirements.ts:188`; `src/project/summary.ts:780`, `:847`;
   `src/runtime/checks-step.ts:172`; and `src/integrations/github-poller.ts:1142`, the bound of the poller's own `limen`
   run. No test waits one out, by the scan of real waiting and the inventory's §1.3.
2. In a test project a command that waits for a lock another live process holds now waits until it is released, or
   until the test moves the clock 60 s (the ticket's Risk). The guards of item 10 end such a wait at once where a test
   holds the lock and expects none; no other test relied on the real 60 s.
3. The hook's shutdown test reads the shutdown's end through `within`, whose one-second re-check may add up to a second
   after the move (1.1 s in the final run), since no file event follows the calls' end.
4. A file clock appends one short line per timer it arms to its process's sign; the folder lies beside the clock file,
   outside the project's checkout, and goes with the test project.
5. The scan compares every route's `timeout` with the job's 90 minutes (`job-minutes`); the research routes' values are
   exceptions anyway.
6. A sign that cannot be written fails its timer (item 6), a path no test reaches: it is the same `fail` as an arming
   that cannot read, which `test/clock.test.ts` tests.
7. The copies of this change's files that the before-runs restored from (`node_modules/.rebuild-review/R-266-after-*.ts`)
   and one probe of `git show` (`R-266-probe.ts`) stay there, since this session may not remove files; nothing reads
   them.
8. Review round 1 (D-092): note 1, the scan counts string durations only, so a numeric value given in-process to a
   route or gate object (`test/research/engine-run.test.ts` `timeout: 60_000`, `test/runtime/queue-reading.test.ts`
   `settleMs: 1`) is not counted; no test waits one out. Note 2 (guessed): the detached tab closer's one retry
   (`src/integrations/herdr.ts`, `closeJobTab` with the default `processClock()`) sleeps on a test project's still
   clock, so in a test where Herdr refuses the close it lingers until the clock folder goes. Note 3: `closeCall` arms
   its timer before `execFile`, so a synchronous throw would leave it armed for up to 60 s.
