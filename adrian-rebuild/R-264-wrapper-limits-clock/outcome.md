<!-- PL: Wynik R-264 (18.12, przy a4433467, szkic implementera po rundzie 2): limit czasu joba, steer przy 80 %, okno stall,
łaska po TERM we wszystkich miejscach (wrapper, reaper, stop, runner kryteriów, runner badań) i limit --prepare chodzą
na zegarze z R-258, a LIMEN_STOP_GRACE_MS jest nazwą usuniętą; awaria zegara trafia przez wymagany callback `failed` do
ścieżki błędu właściciela timera (decyzja 3). Runda 2 (decyzja 5): trzy testy łaski psują plik zegara po znaku TERM i
sprawdzają awarię boczną łaski, więc padają przy a4433467; łaska runnera kryteriów, której zegar padł, kończy się od
razu, scope Checka mimo to się kończy, a log joba nazywa awarię; reaper, --prepare i runner badań mają testy ścieżki
awarii zegara. Pełnej bramki ani fails-before nie uruchamiano (D-161 (a)). -->

# R-264 outcome

## What was done

### Round 1

1. **The clock's failures reach the timer's owner** (Decision 3 (a), `src/clock.ts`). `Clock.after(ms, run, failed)`
   takes a required `failed`, which a clock calls with its named failure on a later turn, never inside `after`, so its
   owner holds the cancel first. A file clock reads the time at an arming and at each event of its folder through
   `bestEffortSync` (`src/side.ts`), the one function that turns a throw into a value, whose sink hands the failure to
   the timers it concerns: the arming's own timer, or every pending timer; the watcher's `error` listener fails every
   pending timer with `SYSTEM_FAILED` naming the file. No callback of `src/clock.ts` throws any more. `now()` still
   throws `BAD_DATA` into its caller's code. `clockOf` is exported, and every clock's sleep rejects with the clock's
   failure. A new `heldWithin(clock, ms, pollMs, holds)` is the one bounded wait on a clock with a real-time poll (an
   exit raises no event): it arms its timer inside its `try`, cancels it on every way out, and throws the clock's
   failure; the handshake, the reaper and the stop use it.
2. **The test's manual clock** (Decision 3 (c), `test/manual-clock.ts`) builds its sleep from `clockOf` and gains
   `fail(error)`, which fails its pending timers as a file clock that stops reading does.
3. **The handshake** (Decision 3 (b), `src/job/spawning.ts`): `waitForHandshake` waits through `heldWithin` inside
   its `try`; a wait that fails, by a clock that cannot be read or a record that does not read, ends the launched
   wrapper with TERM, 1 s, KILL (`endWrapper`, on the machine's clock), fails the job, kind `launch`, "detached wrapper
   did not become ready (its wait failed: ...)", and throws its own failure (`cleanedUp`).
4. **L1, L2 and the group deadline** (Change 1, `src/runtime/wrapper.ts`): the wrapper takes one `processClock()` at
   its start (`WrapperRun.clock`); its time limit and its 80 % steer are timers on it, and `scopeChecked` and
   `engineTimeout` read the group's deadline on it. `armLimits` now runs before the line "worker started, time limit
   ...", so that line is a test's sign that the limits are armed. A clock that fails ends the job `failed`, kind
   `internal`, with the clock's message, which names its file, as an unreadable limits file does (`runningLimit`).
   **The research runner** (`src/research/engine-run.ts`): `runResearchRun(clock = processClock())` passes the clock
   down; its timeout and steer are timers on it (`runLimits`, split out of `watchEngine` for Biome's 70-line limit),
   and a clock that fails ends the run, kind `internal`.
5. **L3** (Change 2, Decision 1): a tick reads the clock after the scope's CPU time, while a tool is pending, and gives
   `stallStep` that time; the peak's `peakAfter` keeps `performance.now()`. L4 (the tick) stays a real interval.
6. **L5 at every site** (Change 3, Decision 2): `stopGraceMs()` returns the 10 s constant (`src/runtime/reap.ts`).
   - The wrapper's forwarded TERM: its grace is armed on the wrapper's clock before the "SIGTERM received" line, only
     while the engine runs, and cancelled at the engine's exit.
   - The exhaustion: `endEngine` arms the grace (`graceFrom`) before the TERM's line. `terminated` races it with the
     engine's end in `beforeScopeEnd` and cancels it on every way out (`settledBy` goes).
   - The reaper: `reapDeadJobs(..., clock = processClock())` and `endLeftoverScopes(..., clock = processClock())` wait
     the grace on the clock (`scopeAfter`, `waitForProcessGroup` through `heldWithin`). `KILL_WAIT_MS` and the 100 ms
     poll stay on the machine's clock, so `waitForProcessGroup` takes its clock explicitly.
   - `limen stop`: the grace waits on `processClock()` and is armed before the stop's own transition.
   - The criteria runner: after a Check's timeout, the grace is `processClock().sleep` raced with the Check's end.
   - The research runner: its KILL after the grace is a timer on its clock.
   - A grace whose clock fails ends at once: the wrapper's two graces record the failure as a side failure, the stop's
     grace as the job's side failure (R-234 Decision 1), and the research runner's as a problem of the run, with the
     KILL at once. The reaper throws it to its run's failure path. The criteria runner threw it too in round 1; since
     round 2 it writes it to the job's log and ends the Check's scope at once (item 11). A failing clock never lengthens
     a bound.
   - `LIMEN_STOP_GRACE_MS` is `removed` (`src/config.ts`), replacement "the tests' clock, LIMEN_CLOCK, which a test
     moves past the 10 s grace", so `ignoredSettings` (`limen status`) names it.
7. **L6** (Change 4, `src/runtime/job-setup.ts`): `setUpJob(..., clock = processClock())`, which the wrapper calls with
   its clock. `spawn` has no limit option any more. A clock timer sends SIGTERM and sets `timedOut`, which replaces
   `Date.now() - start >= timeoutMs`, and the line "prepare failed: timed out after N s" stays. A clock that fails kills
   the command and rejects the setup, which ends the job through the wrapper's `failInternalJob`.
8. **The egress proxy** (`seat/egress-proxy.ts`, deviation 1): each of its four timers gives `failed`, which refuses or
   closes as its bound does.
9. **The tests** (Change 5). Each limit is at its default, and each test moves the clock only after a sign that the
   limit is armed:
   - `test/runtime/wrapper.test.ts`: `:182` (deviation 3), `:594`, `:628`, `:659` (two moves, the grace after the
     TERM's line), `:740` (the grace after the "SIGTERM received" line), `:762` (knob dropped), `:835`, `:852`,
     `:889` and `:1013`. In `:1013` the steer, then its side failure's line, then the timeout come in the test's
     order. New: "a test project's clock that stops holding a number while a job runs ends the job failed, kind
     internal, naming the clock's file".
   - The stall tests serve the scope's `cpu.stat` through FIFOs (`servedScope`, `test/test-project.ts`, deviation 2).
     `ticked()` resolves once a tick that read the pending tools and the clock after the call has ended. The busy
     job's step is 3 times the 2 % idle share of the default window, so it never reads as idle.
   - `test/hook/wake.test.ts:1955`: the prepare's mark, the reviewer's "worker started", and a served tick of the
     stalled job are the signs, then moves to the prepare limit, the window, the steer and the timeout. Its
     one-wake-per-end assertions stay.
   - `test/cli/spawn.test.ts:131`: one move to 80 % of 90 min, which brings the 18-min steer with the job running. A
     leaked 1 s limit would steer "1 min left" and end it.
   - `test/runtime/job-setup.test.ts:63`, `test/runtime/reap.test.ts:236` and `:252`, and
     `test/research/engine-run.test.ts:261` and `:269` run in-process with a manual clock. The grace or limit stays
     pending at its last millisecond and fires at the next one. The reap tests also wait for the engine's mark of the
     ignored TERM before the move.
   - `test/cli/stop.test.ts:208` and `test/job/criteria-runs.test.ts:291` start `limen stop` beside the test, wait
     until the record is terminal (the stop arms its grace before its transition), then move the clock 10 s.
   - `test/job/criteria-runs.test.ts:183` drops the knob: the Check and its detached child end on the TERM.
   - `test/config.test.ts`: the name moves to the `removed` inventory, with its replacement's pattern (Decision 4).
   - `test/clock.test.ts`: four new tests of Decision 3 (a), and the BAD_DATA test reads a missing file with `now()`.
     `test/job/spawning.test.ts` has one new test of Decision 3 (b).

### Round 2 (review round 1, Decision 5)

10. **The three grace tests prove the clock** (Decision 5 (a)). After the TERM's sign each test breaks the test
    project's clock file (`breakClock`, `test/test-project.ts`) and asserts that grace's clock-failure side failure,
    which the start commit, whose graces run on Node's timers, never writes.
    - `test/runtime/wrapper.test.ts` (the forwarded TERM's grace, round 1's `:769`): two jobs whose engines ignore
      TERM. The first keeps the path that proves the KILL: after the "SIGTERM received" line the clock moves 10 s, and
      the log names "TERM grace elapsed; KILL sent to engine". The second job's clock breaks after its "SIGTERM
      received" line, once the first job ended, and its record's `sideFailures` holds "the forwarded TERM's grace" with
      the clock's failure.
    - `test/cli/stop.test.ts` (round 1's `:216`): the worker's stop keeps the move of the clock, since the review job's
      wrapper still runs with its limits armed and a broken clock would end it. The review's stop breaks the clock once
      its record is terminal and its wrapper logs that it waits at the end gate, with no timer left on the clock; its log
      holds "the stop's TERM grace: <the clock's failure>".
    - `test/job/criteria-runs.test.ts` (round 1's `:298`): the same signs (terminal record, end gate), then the clock
      breaks; the stopped job's log holds the stop's grace side failure, and the run's environment assertions stay.
    - The wrapper's clock-file test of round 1 breaks the clock through the same helper.
11. **A criteria run's grace whose clock fails** (Decision 5 (b), `src/job/criteria-runs.ts`). The TERM and the grace
    move into `termAndGrace`, whose grace is a timer on the process's clock that resolves with the clock's failure
    instead of rejecting. `endOf` then ends the Check's scope whatever the grace did, writes "the grace of the scope
    <unit> of a criteria run ended at once: <failure>" to the job's log, and returns the Check's result (timed out), as
    after any grace (deviation 8). New test in `test/job/criteria-runs.test.ts`: a Check that ignores TERM, past its
    time limit; the clock breaks once the Check runs, after the job's end; the Check counts as timed out, killed by
    SIGKILL, its process is absent, and the job's log names the clock's failure with the Check's scope.
12. **The clock-failure paths of the other sites** (Decision 5 (c)), each in-process with `manualClock().fail`:
    - The reaper's grace (`test/runtime/reap.test.ts`): the reap of the deaf job fails with the clock's failure, which
      `reapDeadJobs` returns for the sweep; no KILL comes (the engine lives, the scope's folder stays), and the job
      stays `running` for the next confirmed reap.
    - The `--prepare` limit (`test/runtime/job-setup.test.ts`): the setup rejects with the clock's failure, and the
      prepare command, whose pid it wrote, ends. The two prepare tests share one helper (`preparing`).
    - The research runner's limit (`test/research/engine-run.test.ts`): the run fails, kind `internal`, with the
      clock's message.
    - The research runner's grace: an engine that ignores the timeout's TERM is killed once the clock fails in the
      grace; the report's problems name "the stop's grace: <failure>", and the end stays `timeout`.
    - The egress proxy's four timers have no such test (Open point 6).
13. **The manual clock's `fail`** (`test/manual-clock.ts`) gives a BAD_DATA failure by default and returns the failure
    it handed the timers, so a test compares the owner's failure with it.

## Fails before

### Round 2

The implementer's run at `a4433467`, in a copy outside the checkout: `git archive a4433467` unpacked into the gate's
private TMPDIR as a one-commit repository, as `fails-before.mjs` makes its copy, with `node_modules` linked and round
2's test files over it (`test/test-project.ts`, `test/runtime/wrapper.test.ts`, `test/cli/stop.test.ts`,
`test/job/criteria-runs.test.ts`, `test/runtime/reap.test.ts`, `test/runtime/job-setup.test.ts`,
`test/research/engine-run.test.ts`), and `test/manual-clock.ts` in a form with its own sleep and round 2's `fail`,
since the start commit exports no `clockOf`. Outputs: `/tmp/claude-1000/s/906361938039/scratchpad/r2-before/`
(`test-project.out`, `in-process.out`).

- `TMPDIR=<gate TMPDIR> node --test --test-reporter=spec --test-timeout=120000 --test-name-pattern <its five tests>
  test/runtime/wrapper.test.ts test/cli/stop.test.ts test/job/criteria-runs.test.ts` → exit 1, tests 5, pass 0, fail 5:
  - The wrapper's grace test (25.5 s): `actual: [ 'killed by SIGTERM', [ 'sigterm ignored' ], true, undefined ]`, the
    last expected `true`. The second job ended by the real 10 s grace, with no side failure.
  - The stop test (28.7 s): `+ grace: false` `- grace: true`. Both stops waited the real grace.
  - The environment test of `test/job/criteria-runs.test.ts` (15.2 s): "the grace ended on the clock", actual `false`.
  - The Check grace test (15.6 s): `actual: { result: [ 'AC-1', null, 'SIGKILL', true ], deaf: 'absent', line: false }`.
    The real grace ran out, then the scope ended; no line names a clock.
  - The wrapper's clock-file test (round 1's, now through `breakClock`): `waitJob` "failed within 120000 ms:
    spawnSync ... ETIMEDOUT". The start commit's wrapper has no clock that could fail.
- `TMPDIR=<gate TMPDIR> node --test --test-reporter=spec --test-timeout=30000 --test-name-pattern <its five tests>
  test/runtime/job-setup.test.ts test/runtime/reap.test.ts test/research/engine-run.test.ts` → exit 1, tests 5,
  cancelled 5, each "test timed out after 30000ms": the start commit's setup, reaper and research runner take no
  clock, so the manual clock's `armed()` never resolves. The five are the four new tests of item 12 and round 1's
  prepare-limit test, whose body moved into `preparing`.

### Round 1

The implementer's in-tree run, with every changed test file in place, `test/manual-clock.ts` still with its own sleep
(the start commit has no exported `clockOf`), and `src/` and `seat/` at `a4433467`. Each group was run with
`TMPDIR=<gate TMPDIR> node --test --test-reporter=spec --test-timeout=90000 --test-name-pattern <its tests> <files>`.
Outputs: `/tmp/claude-1000/s/906361938039/scratchpad/before/*.out`.

- `test/clock.test.ts`, `test/config.test.ts`, `test/job/spawning.test.ts`: tests 8, pass 2, fail 6. The run hung
  and was stopped by `kill` of its own test process after 25 min: at the start commit the watch that threw stays open,
  which is note 2 of R-258's review.
  - "a timer armed on a file clock whose file is missing ...": `after` threw `BAD_DATA ... ENOENT` into the test
    (`at Object.after (src/clock.ts:115)`).
  - "a pending timer of a file clock whose file stops holding a number ...": `Error [LimenError]: ... expected a whole
    number of epoch milliseconds, got "soon\n"` thrown `at FSWatcher.<anonymous> (src/clock.ts:120)`, an uncaught
    exception.
  - "a process whose file clock's file stops holding a number ...": `+ [1, 'armed\n'] - [0, 'armed\nfailed BAD_DATA\n']`.
  - "a file clock's sleep rejects with BAD_DATA ..." failed, the same uncaught throw. The final version only attaches
    the rejection handler before the write; at the start commit the sleep never rejects.
  - "the registry holds every name of R-015's inventory ...": `LIMEN_STOP_GRACE_MS` is `test`, not `removed`.
  - "a clock that cannot be read fails the wait ...": `+ [true, 'starting', undefined, false] - [false, 'failed',
    'launch', true]`. The wrapper was left alive and the job starting.
- `test/runtime/wrapper.test.ts`:
  - `:182` failed at the test timeout (no steer at the clock's 80 %).
  - `:594`, `:628`, `:835`, `:852` and the new clock-file test failed or were cancelled: `waitJob` "failed within
    120000 ms: spawnSync ... ETIMEDOUT". The real 90-minute limit, 3-minute window or setTimeout did not follow the
    clock.
  - `:659`, `:889` and `:1013` failed or were cancelled at the test timeout of 90 s: no timeout line, no stall, no
    steer.
  - `:740` passed, in 13.3 s, and `:762` passed (deviation 4).
- `test/cli/spawn.test.ts:131`: cancelled at 92 s (no steer after the move).
- `test/hook/wake.test.ts:1955`: cancelled at 90 s.
- `test/runtime/job-setup.test.ts:63`, `test/runtime/reap.test.ts:236`, `:252`, `test/research/engine-run.test.ts:261`
  and `:269`: all cancelled at 90 s. The manual clock got no timer, since the start commit's code takes none.
- `test/cli/stop.test.ts:208` (33.3 s), `test/job/criteria-runs.test.ts:183` (9.3 s) and `:291` (17.0 s): passed
  (deviation 4).

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-264.fails` → exit 0; at `a4433467` with this ticket's new and changed test files, tests
373, pass 353, fail 14, cancelled 6, in 11 files (`test/cli/spawn.test.ts`, `test/cli/stop.test.ts`,
`test/clock.test.ts`, `test/config.test.ts`, `test/hook/wake.test.ts`, `test/job/criteria-runs.test.ts`,
`test/job/spawning.test.ts`, `test/research/engine-run.test.ts`, `test/runtime/job-setup.test.ts`,
`test/runtime/reap.test.ts`, `test/runtime/wrapper.test.ts`): the rewritten limit tests time out at HEAD, which has no
clock under the wrapper's limits; the clock's failure tests fail; four files do not load (`clockOf` is exported only
by this change). `test/clock.test.ts`'s process did not end at HEAD, whose file clock keeps its watch after a failure
(the defect of Decision 3 (a)); the main session ended that process by its PID after 68 minutes, and `node --test`
recorded the file as failed. The main session's gate on this tree: `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-264.gate` → exit 0 (4595 of 4595, tools 873 of 873).

The main session's run and gate above are round 1's: they ran round 1's test files and tree, before round 2.

The main session's round 2 run: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-264.fails` → exit 0; at `a4433467` with round 2's test files, tests 374, pass 350, fail
18, cancelled 6, in the same 11 files; `test/clock.test.ts`'s process again did not end at HEAD and was ended by the
main session by its PID once it was the last file running (after about 25 minutes). The main session's gate on round
2's tree: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-264.gate` → exit 0 (4600 of 4600,
tools 873 of 873).

## Proof

Run from the repository root with `TMPDIR` set to the gate's private folder (`adrian-rebuild/tools/gate-env.mjs`). The
full gate and `fails-before.mjs` are the main session's (D-161 (a)).

### Round 2

Outputs: `/tmp/claude-1000/s/906361938039/scratchpad/r2-ac1.out`.

- AC-1: `node --test --test-timeout=180000 test/runtime/wrapper.test.ts test/runtime/job-setup.test.ts
  test/runtime/reap.test.ts test/cli/stop.test.ts test/job/criteria-runs.test.ts test/research/engine-run.test.ts
  test/cli/spawn.test.ts test/hook/wake.test.ts test/config.test.ts` → exit 0, tests 406, pass 406: round 1's 401 and
  the five new tests.
- `node --test --test-reporter=spec --test-timeout=180000 test/runtime/job-setup.test.ts test/runtime/reap.test.ts
  test/research/engine-run.test.ts test/config.test.ts test/clock.test.ts test/structure.test.ts
  test/test-project.test.ts` → exit 0, tests 235, pass 235. AC-5's `test/structure.test.ts` is inside it, with T-31's
  scan of real waiting, the duplicate-name scan and the comment scan.
- The five rewritten test-project tests alone, `--test-name-pattern`, before the AC-1 run → exit 0, tests 5, pass 5.
- AC-2: `git grep -n -F 'LIMEN_STOP_GRACE_MS' -- test ':!test/config.test.ts'` → exit 1.
- AC-3: `git grep -n -E '(toolStall|prepare): "[0-9]+s"|workerTimeout\(p, "[0-9]+s"\)' -- test` → exit 1.
- AC-4: `git grep -n -F 'timeout:' -- src/runtime/job-setup.ts` → exit 1.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src test seat` → exit 0, 458 files.
- After the last rename in `src/job/criteria-runs.ts` (`termAndGrace`): `node --test test/job/criteria-runs.test.ts` →
  exit 0, tests 17, pass 17; `node --test test/structure.test.ts` → exit 0, tests 125, pass 125; AC-6 and AC-7 again →
  exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files.

AC-8 (judgment), round 2:
- **Each test added or rewritten in round 2 fails at the start commit** (Fails before → Round 2), the three grace tests
  of review finding 1 included.
- **No real grace is left in them.** Durations in the AC-1 run, under the load of nine files at once, against the
  start commit's run:
  - The wrapper's grace test: 5.5 s (25.5 s).
  - The stop test: 16.1 s (28.7 s), 11.3 s when run alone.
  - The environment test: 11.2 s (15.2 s).
  - The Check grace test: 9.1 s (15.6 s), one second of it the Check's limit (Open point 7).
  - The in-process tests: 0.2 to 1.1 s.
- **A grace ends on the clock's failure only after the test breaks the clock**, and the test breaks it only after the
  sign that the grace is armed: the TERM's line, the stop's terminal record with the end gate's line, the Check's pid
  file, `armed()` of the manual clock.
- **No test of round 2 sleeps or retries.** They wait on file events (`until`), the record and the log, and the
  prepare command's end through `exitedWithin`, the one shared poll of processes.

### Round 1

Outputs: `/tmp/claude-1000/s/906361938039/scratchpad/after/*.out`.

- AC-1, each file run alone with `node --test --test-timeout=180000 <file>`:
  - `test/runtime/wrapper.test.ts`: exit 0, tests 46, pass 46.
  - `test/cli/stop.test.ts`: exit 0, tests 16, pass 16.
  - `test/job/criteria-runs.test.ts`: exit 0, tests 16, pass 16.
  - `test/cli/spawn.test.ts`: exit 0, tests 172, pass 172.
  - `test/hook/wake.test.ts`: exit 0, tests 73, pass 73.
  - `node --test test/structure.test.ts test/clock.test.ts test/config.test.ts test/job/spawning.test.ts
    test/seat/egress-proxy.test.ts test/runtime/job-setup.test.ts test/runtime/reap.test.ts
    test/research/engine-run.test.ts test/test-project.test.ts`: tests 272, pass 271, fail 1. The one failure was
    "a file clock's sleep rejects ...": the test attached its handler after the write, a defect of the test. Fixed, then
    `node --test test/clock.test.ts` → exit 0, tests 14, pass 14, and `node --test test/runtime/job-setup.test.ts` →
    exit 0, tests 3, pass 3 after the last comment edit.
- Neighbouring files that run the changed code, once each, all exit 0:
  - `test/cli/seat-sweep.test.ts`: 75 of 75.
  - `test/cli/continue.test.ts`: 70 of 70.
  - `test/cli/group.test.ts`: 94 of 94.
  - `test/seat/research-account.test.ts`: 55 of 55.
  - `test/job/finalize.test.ts`: 31 of 31.
  - `test/job/continuation.test.ts`: 3 of 3.
  - `test/research/runs.test.ts`: 21 of 21.
- AC-2: `git grep -n -F 'LIMEN_STOP_GRACE_MS' -- test ':!test/config.test.ts'` → exit 1.
- AC-3: `git grep -n -E '(toolStall|prepare): "[0-9]+s"|workerTimeout\(p, "[0-9]+s"\)' -- test` → exit 1.
- AC-4: `git grep -n -F 'timeout:' -- src/runtime/job-setup.ts` → exit 1.
- AC-5: `node --test test/structure.test.ts`, inside the 272-test run above: all its tests pass. That includes T-31's
  scan of real waiting, T-01's handler scan and the duplicate-name scan.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src test seat` → exit 0, 458 files.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files.

AC-8 (judgment), round 1:
- **The rewritten tests fail before the change** (above), except the three grace tests of deviation 4 and the two that
  only drop a knob whose limit they never waited out.
- **They no longer wait the limit.** After the change:
  - `wrapper.test.ts:740` takes 3.2 s (13.3 s before).
  - `stop.test.ts:208` takes 12.2 s (33.3 s).
  - `criteria-runs.test.ts:291` takes 11.4 s (17.0 s).
  - The wrapper's timeout and stall tests take 2.8 to 4.6 s, where the waits alone were 1 to 4.5 s.
  - The in-process tests take 0.16 to 0.46 s.
- **A limit fires only after the test's move passes it.** Every test project's clock stands until a test moves it, so
  no limit can pass by itself. The manual-clock tests show each bound still pending at its last millisecond:
  - `pending()` is `[limit]` at `limit - 1` for the prepare limit, the reaper's grace and the research timeout.
  - The handshake's equivalent is R-258's test.
- **The order is the test's.** `wrapper.test.ts:1013` and `:182`, `wake.test.ts:1955` and the research steer test
  check the steer with the job running before the move that ends it.
- **No test of this ticket sleeps or retries.** The tests wait on file events (`until`), FIFO reads, child output and
  exits. `exitedWithin`'s poll is the one shared poll of processes. T-31's scan passes.
- **The peak's test reads a real rate.** `wrapper.test.ts:917` is unchanged and passes, and `peakAfter` keeps
  `performance.now()` (Decision 1).

## Unmeasured

- `unmeasured` (M-10): the suite's summed waiting this ticket removes. One run under this machine's load says little,
  and M-10, the gate's run time at the stage's close, is the measure.

## Deviations from the ticket

1. **`seat/egress-proxy.ts` changes**, a file the ticket does not name: `failed` of `after` is required (Decision 3
   (a) as a type), so each of the proxy's four timers gives one. They refuse or close as the bound does.
2. **`test/test-project.ts` gains `servedScope`**, the FIFO server of a scope's `cpu.stat` with a count of reads, and
   it replaces `BUILD` of `wrapper.test.ts`. It is the sign that a tick has read the pending tool, which the stall
   tests need before they move the clock.
3. **`wrapper.test.ts:182` is rewritten here**, though the ticket's split leaves the queue's tests to R-265. Its job's
   end is the time limit (L1), a 2 s worker limit that no longer passes without a move. The queue's waits in it stay
   real time.
4. **Three grace tests pass at the start commit too** (round 1; review finding 1, resolved in round 2 by item 10): `wrapper.test.ts:740`, `stop.test.ts:208` and
   `criteria-runs.test.ts:291`. Without the knob, the start commit's 10 s grace passes in real time within their
   bounds (20 s, the test timeout). They now take no real grace (durations above). A bound shorter than 10 s would make
   them fail before, at the cost of a timing bound under the gate's load (z. 17), so I kept the bounds.
   `wrapper.test.ts:762` and `criteria-runs.test.ts:183` only drop the knob and pass before, as the ticket expects:
   their engines end on the TERM.
5. **`after` never throws on a clock failure.** The arming's failure reaches `failed` on the next turn, so a signal
   handler or a timer callback that arms one needs no other path. `waitForHandshake` still arms inside its `try`, and
   its `catch` also ends the wrapper on a record that does not read. R-258's BAD_DATA test now reads the missing file
   with `now()`; the arming's failure has its own test.
6. **A grace whose clock fails ends at once** (item 6) where Decision 3 (a) says "its failure path". A grace is a side
   channel of an end already decided (R-234 Decision 1 for the stop), so its failure is a side failure and the KILL or
   the scope's end comes now. A limit whose clock fails ends the job as `internal`.
7. **`heldWithin` is new in `src/clock.ts`**, the bounded wait that the handshake, the reaper and the stop share
   (T-25), as the coordinator's message allowed.

Round 2:

8. **A criteria run's grace whose clock fails is a line of the job's log, and the run goes on** (item 11). Round 1
   rejected the run, and Decision 5 (b) asks only that the Check's scope still ends. A rejected run leaves no trace of
   the clock's failure, since the runner's output is ignored (`startLimen`, src/runtime/launcher.ts), and it stays
   `pending` until the sweep restarts it, so the Check's result is lost. Like the other graces of this ticket
   (deviation 6), this grace is a side channel of an end its limit decided, so its failure goes where `endOf` already
   writes a scope's failed TERM or end. The alternative was a `try`/`finally` that ends the scope and then rethrows.
9. **The wrapper's grace test holds two jobs.** Decision 5 (a) keeps the move past 10 s where it proves the KILL, and
   asks for a broken clock in the same test. One clock cannot both pass and fail one grace, so the second job's grace
   fails. The test checks one mechanism, the forwarded TERM's grace on the clock, at both of its ends (T-29 (3)).
10. **The stop test keeps a move of the clock for the worker's stop.** The review job's wrapper still runs with its
    limits on the clock at that time, and a broken clock would end that job `internal`.
11. **The signs of (a) add the end gate's line to the terminal record** in the stop test and the environment test.
    Once the wrapper logs that it waits at the gate, its engine has ended and its limits are disarmed, so the broken
    clock reaches only the stop's grace.
12. **Helpers outside the ticket's file list**: `breakClock` and `clockFileOf` in `test/test-project.ts` (changed in
    round 1 too), `preparing` in `test/runtime/job-setup.test.ts`, and `blockedRun` in
    `test/research/engine-run.test.ts`, which `withBrokenRecord` now uses too.

## Open points

1. The watcher's `error` listener path of a file clock has no test: no test can make an `FSWatcher` emit `error` on
   demand. Its code is the same `fail` as the tested paths.
2. The spawner still sets a group member's `LIMEN_TIMEOUT_MS` from `Date.now()` (`src/job/spawning.ts:1217`, `:1280`,
   `src/job/continuation.ts:882`), and `limen group start` writes its deadline from `Date.now()`
   (`src/job/group-control.ts:471`). Only the wrapper reads the deadline on its clock, as the ticket names. In a test
   project the frozen clock lags real time, so a member's limit stays the spawner's value.
3. While a test project's clock stands, a pending tool's stall watch keeps every tick's sample: there is no window to
   trim by. This affects tests only (the seat runs on the system clock), and the memory grows by one small object per
   50 ms tick.
4. `wrapper.test.ts:889` reads the busy job's state after a tick that came after the move. A stall decided at that
   tick would show only once its TERM and transition are written, the same order the test had before.
5. Whether the main session's `fails-before.mjs` shows the rewritten tests failing at HEAD depends on its copy of
   `test/manual-clock.ts`, which now imports `clockOf`. That export exists only after this change, so every test file
   that imports the manual clock fails to load at HEAD. That is a load failure, not a failure of the mechanism; the
   in-tree run above is the mechanism's proof (D-276 (4)).
6. **The egress proxy's four timers** (`seat/egress-proxy.ts`, deviation 1) each give `failed`, and no test makes
   their clock fail (Decision 5 (c) puts them here). The proxy runs on `systemClock`, which never fails, so those paths
   run only with a clock a test injects.
7. **The Check grace test waits the Check's real limit of one second** (`LIMEN_CRITERIA_MINUTE_MS`), as the test at
   `test/job/criteria-runs.test.ts:189` (`:183` at the start commit) does. A Check's limit (L7) is R-265's; when R-265 moves it onto the clock and
   drops that knob, this test moves with it.
8. **A reap whose clock fails sends no KILL** (item 12): the scope that got the TERM keeps running until the next
   confirmed reap, which tries again. The test pins that behaviour of round 1; on the seat the clock is the system's.
