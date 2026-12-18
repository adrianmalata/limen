<!-- PL: Wynik R-265 (18.12, przy fadc3153): progi kolejki startowej, jej settle i limit Checka chodzą na zegarze z R-258;
znaczniki queued.since, last-start i leftAt pisze ten sam zegar, a LIMEN_CRITERIA_MINUTE_MS jest nazwą usuniętą. Decyzja 2:
settle w start-gate.json przyjmuje "0s" (wyłączony), a projekt testowy go wyłącza; limit Checka, którego zegar padł, kończy
scope Checka od razu i zapisuje powód w runie. Runda 2 po bramce (Decyzja 3): test kolejki w spawn.test.ts przesuwa zegar
o sekundę między spawnami. Bramka sesji głównej 4602/4602, fails-before exit 0, recenzja PASS w rundzie 1. -->

# R-265 outcome

## Round 2: the gate's failure (Decision 3)

- **The failure.** The main session's gate (`node_modules/.rebuild-review/R-265.gate`): `test/cli/spawn.test.ts` "a held
  gate starts its queued jobs by priority, then by queue time, …" got `…, 2 ahead` where `…, 3 ahead` is expected. The
  test queues `early` and then `late` with no move of the project's clock, so both `queued.since` are the clock's one
  time (Change 2). Both jobs also have one label, `The demo project has… · worker r1 · F001` (T-24), so their ids differ
  only in the random token, and `startOrder` (`src/runtime/queue-reading.ts:289-290`), whose last key is the id, puts
  `late` ahead of `early` in about half of the runs.
- **What changed.** Only that test: between the spawns of `early` and `late` it moves the project's clock by one second
  (`advanceClock(p, 1_000)`), with a comment that says why. No file of `src/` changed in this round. One second is far
  below the queue's diagnoseAfter (30 min), and no queued job has a limit on the clock armed before its engine starts.
- **The tests moved**, every test whose result depends on the queue-time order of jobs queued in one project:
  1. `test/cli/spawn.test.ts:1181`, the test above. It is the only one. Every other test that holds the gate
     (`test/cli/stop.test.ts:128`, `test/hook/wake.test.ts:2087` and `:2103`, `test/runtime/wrapper.test.ts:162`,
     `:185`, `:222`, `:474` and `:1103`, `test/cli/spawn.test.ts:3775`) queues one job, and
     `test/test-project.test.ts:239` queues one beside a job that already started; the only tests that read a start
     order or a count of jobs ahead are this one (`loggedAt`, "3 ahead") and `test/cli/spawn.test.ts:3779` ("0 ahead",
     one job). `test/runtime/start-queue.test.ts` queues one job per test, beside entries the test writes with priority
     1; `test/cli/seat-queue.test.ts` and `test/cli/seat-sweep.test.ts` write their entries' `queuedAt` themselves. A
     group member does not enter the queue (`src/runtime/wrapper.ts:343`).
- **Equal stamps need no order of their own in code.** `startOrder` already orders two entries of one priority and one
  queue time by their ids, so the order is total: every waiting wrapper and `limen seat queue` read the same one, and no
  two jobs count each other ahead or both start first. What the id does not give is the order of arrival, which matters
  only where two jobs queue at one time of the clock. On the seat the clock is the machine's, as `new Date()` was before
  this ticket, so a tie still needs two queue entries in one millisecond and meets the same id order as before; in a
  test project the clock stands, and the time between two spawns is the test's own move (T-31 (3)). An order by arrival
  would need a counter that every wrapper shares under the queue's lock: a new mechanism for a case that only a test with
  no move makes.
- **Proof.** Run from the repository root with `TMPDIR=<the gate's TMPDIR>` (`adrian-rebuild/tools/gate-env.mjs`);
  outputs in `/tmp/claude-1000/s/965751259428/scratchpad/r265-round2/`. The full gate and `fails-before.mjs` are the
  main session's (D-161 (a)).
  - Before the change: `node --test --test-reporter=spec --test-timeout=180000 --test-name-pattern "a held gate starts
    its queued jobs by priority" test/cli/spawn.test.ts`, 8 runs, 4 at a time (`before/run-1.out` to `run-8.out`):
    4 exit 1 (tests 1, fail 1, each `+ … 2 ahead` against `- … 3 ahead`, as in the gate) and 4 exit 0. This measures
    the tie's rate; no run was repeated to get a result.
  - After it, the same command, 8 runs (`after/run-1.out` to `run-8.out`): 8 exit 0, tests 1, pass 1 each.
  - `node --test --test-reporter=spec --test-concurrency=4 --test-timeout=180000 test/cli/spawn.test.ts`, three runs:
    two at once (`after/spawn-1.out`, `after/spawn-2.out`), tests 172, pass 172, fail 0 each, their exit codes not
    kept (the script's handler that read them ended first); a third (`after/spawn-3.out`) exit 0, tests 172, pass 172.
  - `node --test --test-reporter=spec --test-timeout=180000 test/structure.test.ts` → exit 0, tests 125, pass 125.
  - `npx tsc --noEmit` → exit 0.
  - `npx biome check --error-on-warnings src test` → exit 0, 439 files.
  - `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
  - `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files.
- **Deviations from the ticket in this round:** none.

## What was done

1. **L7, a Check's limit** (`src/job/criteria-runs.ts`). The runner takes one `processClock()` per run (`executeRun`) and
   passes it to each command. A command's limit is `timeLimit(clock, minutes × 60 s)`: timers on the clock of at most
   `LONGEST_TIMER_MS` each (Decision 7: no upper bound), armed before the Check's scope starts, so whatever the Check writes
   is a test's sign that a move of the clock reaches the limit (open point 1). The grace after the TERM runs on the same
   clock (`termAndGrace`). The wait for the end of a killed scope (`KILL_WAIT_MS`) stays on the machine's clock
   (`endedAfterKill`), as R-264 left the reaper's. A limit whose clock fails ends the Check's scope at once, with no TERM,
   and the ID has no result: the run's reason gets `<ID> ended at once with no result: the clock of its time limit failed:
   <message>` (open point 1). `minuteMs()` and its knob are gone; the minute is 60 s.
2. **`LIMEN_CRITERIA_MINUTE_MS` is a `removed` name** (`src/config.ts`), replacement "the tests' clock, LIMEN_CLOCK, which a
   test moves past a Check's time limit, whose minute is 60 s", so `limen status` names it where an environment still sets
   it. `test/config.test.ts` lists it under `removed` with its replacement's pattern (R-264 Decision 4).
3. **L9, the queue's thresholds** (`src/runtime/start-queue.ts`). `enterStartQueue(jobDir, clock)` writes `queued.since`
   from the clock; `waitForStart(jobDir, stop, clock)` reads the thresholds as the clock's now less the queue time
   (`atThresholds`), writes `leftAt` from the clock (`leaveQueue`), and times the start notice's wait on it
   (`started`). The wrapper passes its one clock (`src/runtime/wrapper.ts`, `startedRunning`). Both parameters default to
   `processClock()`. The poll (L8) stays real time with `LIMEN_START_POLL_MS`; the detail's 60 s refresh and the
   diagnosis's `diagnosedAt` and advisory `at` stay on `Date` (open point 3).
4. **L10, the queue's settle.** `last-start` is written from the clock (`decide`), and `settleLeft(gate, now)`
   (`src/runtime/queue-reading.ts`) takes the clock's now from its caller.
5. **Decision 2: a zero settle.** `start-gate.json`'s `settle` takes `"0s"`, which turns the settle off, through its own
   validator (`settleDuration`, `src/runtime/queue-reading.ts`); `diagnoseAfter`, `failAfter` and every other duration
   still refuse zero. The test project writes `{"settle":"0s"}` (`test/test-project.ts`). `docs/jobs.md` → "Settle" says
   that `"0s"` turns it off and that the file's other durations are longer than zero.
6. **`limen seat queue`** (`src/runtime/queue-report.ts`) reads one time of the process's clock, `queueReport(clock)`, for
   its settle and its waits (open point 2).
7. **The tests.**
   - `test/runtime/wrapper.test.ts`, the failAfter test (old line 148, now 181): no gate file of its own; after the job's
     first `queued:` line the test moves the clock by `queue-fail-hours` (2 h), and the job ends failed, kind `queue`,
     with the exact detail `queued for 2h without a start: CPU 10% idle (gate 25%), memory 80% free (gate 20%)`.
   - `test/runtime/wrapper.test.ts`, the queued timeout test (old line 182, now 212): R-264 had already rewritten it
     (its deviation 3); only its comment changes, naming that the move of 90 min passes the queue's diagnoseAfter on the
     same clock and stays below its failAfter (open point 5).
   - `test/job/criteria-runs.test.ts`: "a Check that outlives its time limit …" (old line 183) and R-264's grace test
     (Decision 1) keep `[timeout: 1m]` and move the clock one minute once the Check wrote its pid; the grace test breaks
     the clock once the tests' systemctl logged the TERM to the Check's scope. New: "a Check whose time limit's clock fails
     …". Shared helpers `checkRunning` and `checkUnit`.
   - `test/runtime/start-queue.test.ts`: every wait runs on a manual clock that stands at 2026-01-05 09:00 UTC, far from
     the machine's time; `since` is back-dated from that clock's now (inventory §8 5), `last-start` is written at it, and
     `leftAt` is asserted equal to it.
   - `test/runtime/queue-reading.test.ts`: the settle test reads `settleLeft` at two times of a clock (30 s and 60 s after
     the start, exact, no tolerance); new: "a start-gate.json whose settle is "0s" turns the settle off, and a threshold of
     "0s" is ignored".
   - `test/cli/seat-queue.test.ts`: the queue times come from the project's clock (`clockNow`, new in
     `test/test-project.ts`), moved an hour ahead of the machine's first.
   - `test/structure.test.ts`: `src/clock.ts` joins `READ_WAITS` (deviation 2).

## Where the shown waits read their time (Change 3)

- **`limen seat queue`**: `src/runtime/queue-report.ts:26` (`const now = clock.now()`, the process's clock), used for the
  waits at `:46` (`now - entry.queuedAt`) and the settle at `:34` (`settleLeft(gate, now)`). An entry's `queuedAt` is
  `Date.parse(since)` (`src/runtime/start-queue.ts:107`), and `since` comes from the wrapper's clock
  (`src/runtime/start-queue.ts:75`). On the seat both are the system clock, as before; in a test project both are the
  project's clock file.
- **The wake's "Start queue: waited …"**: `src/job/wake-text.ts:361` → `timeWaited`, `src/job/record.ts:1749`
  (`leftAt − since`). Both stamps now come from the wrapper's clock: `since` at `src/runtime/start-queue.ts:75`, `leftAt`
  at `:227`. The start notice (`startNotice`, `src/job/wake-text.ts:368`) reads the same two stamps.
  `test/hook/wake.test.ts` (AC-1) passes unchanged: its queued jobs wait 0 s on a standing clock.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-265.fails` → exit 0 at `fadc3153` with round 1's tests: tests 256, pass 239, fail 11,
cancelled 6, in `test/cli/seat-queue.test.ts`, `test/config.test.ts`, `test/job/criteria-runs.test.ts`,
`test/runtime/queue-reading.test.ts`, `test/runtime/start-queue.test.ts`, `test/runtime/wrapper.test.ts` and
`test/structure.test.ts`. Each test that failed or was cancelled:
- limen seat queue: the open gate with its reading, and two waiting jobs of the project, the higher priority first (2 s)
- the registry holds every name of R-015's inventory with the kind it gives, and no other name (0 s)
- a Check whose time limit's clock fails is ended with its scope at once, and the run records it not run, naming the clock's failure (123 s)
- a start-gate.json whose settle is "0s" turns the settle off, and a threshold of "0s" is ignored (0 s)
- the default gate holds a start for 60 seconds after the seat's last start (0 s)
- a job queued past diagnoseAfter gets its diagnosis in queueWait and in one advisory, and keeps waiting (5 s)
- a job queued past failAfter leaves the queue and ends its wait failed, naming the wait and the last reading, and leaves its record to its finisher (0 s)
- a job that leaves the queue to start keeps its wait in queueWait, with the time it left (0 s)
- a job queued behind a held gate whose folder is removed stops waiting, leaves the queue and recreates nothing (180 s)
- a job queued behind a held gate whose folder is recreated without its record stops waiting, leaves the queue and writes nothing into the folder (180 s)
- a job whose record goes while its wait's record change waits for the job's lock stops waiting after the change and writes nothing more (0 s)
- QUEUE_RECORD_UNREADABLE: a queued job whose record check fails with an error other than ENOENT ends its wait as an environment failure, with the cause in its log (180 s)
- QUEUE_RECORD_UNREADABLE: a queued job whose record check fails ends its wait with that failure also when its log cannot take the line (180 s)
- QUEUE_RECORD_UNREADABLE: a queued job whose record check fails ends its wait with that failure also when its queue entry cannot be removed (180 s)
- a queued job whose queue's entries folder cannot be listed ends its wait with the listing's failure (180 s)
- a queued job whose wait passes the gate file's failAfter ends failed, kind queue, keeps its wait in queueWait and starts no engine (23 s)
- T-04: no read command's handler reaches a wait through its imports, but the named bounded readings and waits of change operations (3 s)

The six that stopped at about 180 s are cancelled waits: at the start commit a held queue's wait reads the machine's time
against a queue time back-dated from the clock, so the wait the test watches never ends. Round 2 changes only
`test/cli/spawn.test.ts` (a clock move between two spawns), which passes at `fadc3153` as well, so this run stands
(Decision 3).

The implementer's in-tree runs (D-276 (4)): every changed test file in place, `src/` at `fadc3153`. Run with
`TMPDIR=<the gate's TMPDIR>` (`adrian-rebuild/tools/gate-env.mjs`). Outputs:
`/tmp/claude-1000/s/965751259428/scratchpad/before/`.

- `node --test --test-reporter=spec --test-timeout=20000 test/runtime/start-queue.test.ts test/runtime/queue-reading.test.ts
  test/config.test.ts` → exit 1, tests 66, pass 53, fail 7, cancelled 6 (`in-process.out`):
  - "the registry holds every name of R-015's inventory …": `+ LIMEN_CRITERIA_MINUTE_MS: 'test'`, `- … 'removed'`.
  - "a start-gate.json whose settle is "0s" …": `+ settleMs: 60000`, `- settleMs: 0`, and the ignored list also holds
    `settle: expected a duration such as 90s, 20m or 2h, got "0s"`.
  - "the default gate holds a start for 60 seconds …": actual `[0, 0]`, expected `[30000, 0]`.
  - "a job queued past diagnoseAfter …": "the wait gets its diagnosis", `false !== true`.
  - "a job queued past failAfter …": `+ failed: 'queued for 8337h44m without a start: …'`, `- … 'queued for 2h1m …'`.
  - "a job that leaves the queue to start …": `+ leftAt: '2026-12-18T16:43:51.988Z'`, `- leftAt: '2026-01-05T09:00:00.000Z'`.
  - The other start-queue tests fail or time out at 20 s for the same reason: the start commit reads the machine's time
    against a queue time back-dated from the manual clock, so each held wait ends at its first poll, queued for about
    8336 h. They only pass the clock on; they check no threshold.
- `node --test --test-reporter=spec --test-timeout=60000 --test-name-pattern "gate file's failAfter|limen seat queue: the
  open gate" test/runtime/wrapper.test.ts test/cli/seat-queue.test.ts` → exit 1, tests 2, fail 2 (`plant-queue.out`):
  - The failAfter test (22.7 s): "the job ends once its wait passes failAfter", `false !== true`. The start commit's
    wait counts on the machine's time, so the move of 2 h passes nothing.
  - The seat queue test: `waiting 0s` for both jobs where `2m` and `5m` are expected, and the start commit ignores
    `"settle":"0s"` (`start gate: ignored start-gate.json: settle: …`, `settle 1m`).
- `node --test --test-reporter=spec --test-timeout=30000 --test-name-pattern "outlives its time limit|grace's clock fails"
  test/job/criteria-runs.test.ts` → exit 1 (`criteria.out`):
  - "a Check that outlives its time limit …": `test timed out after 30000ms`; the Check's minute is a real minute.
  - The grace test of Decision 1: `test timed out after 30000ms`; no TERM before a real minute.
- `node --test --test-reporter=spec --test-timeout=30000 --test-name-pattern "time limit's clock fails"
  test/job/criteria-runs.test.ts` → exit 1, tests 1, fail 1 (`criteria-clock-failure.out`, run again with this test's final
  form and `src/` at `fadc3153`): `waiting for job … failed within 120000 ms: spawnSync … ETIMEDOUT`. At the start commit
  the broken clock does not touch the Check's limit, a real 30 minutes, so the Check's `sleep 600` runs on.

The two tests with `[timeout: 1m]` fail at the start commit only under a test timeout below a minute (open point 6):
at the suite's 180 s timeout, the start commit's real minute passes within `waitJob`'s 120 s bound.

## Proof

Run from the repository root with `TMPDIR=<the gate's TMPDIR>`. Outputs: `/tmp/claude-1000/s/965751259428/scratchpad/after/`.
The full gate and `fails-before.mjs` are the main session's (D-161 (a)).

- AC-1: `node --test --test-timeout=180000 test/runtime/wrapper.test.ts test/runtime/start-queue.test.ts
  test/job/criteria-runs.test.ts test/hook/wake.test.ts test/config.test.ts` → exit 0, tests 186, pass 186 (`ac1.out`).
- AC-2: `git grep -n -F 'LIMEN_CRITERIA_MINUTE_MS' -- test ':!test/config.test.ts'` → exit 1.
- AC-3: `git grep -n -F 'QUEUED_TIMEOUT_MS' -- test` → exit 1.
- AC-4: `node --test test/structure.test.ts` → exit 0, tests 125, pass 125, after deviation 2.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src test` → exit 0, 439 files.
- `node --test --test-timeout=180000 test/structure.test.ts test/runtime/queue-reading.test.ts test/runtime/queue-report.test.ts
  test/cli/seat-queue.test.ts test/boundary.test.ts test/test-project.test.ts test/clock.test.ts` → tests 218, pass 217,
  fail 1 before deviation 2 (`more.out`); the one failure was T-04's walk, `seat queue: src/clock.ts calls setTimeout in a
  promise`. After it: `test/structure.test.ts` 125 of 125.
- Neighbours that run the queue and the plant's gate file: `node --test --test-concurrency=4 --test-timeout=180000
  test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/stop.test.ts test/cli/status.test.ts test/cli/show.test.ts
  test/cli/seat-sweep.test.ts` → exit 0, tests 437, pass 437 (`neighbours.out`).
- After the last edit of `src/runtime/queue-reading.ts`: `node --test test/runtime/queue-reading.test.ts
  test/runtime/queue-report.test.ts test/runtime/start-queue.test.ts` → tests 37, pass 37; AC-5 and AC-6 again → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0, 46 files.

AC-7 (judgment):
- **Each rewritten test fails at the start commit** (Fails before), with its short value gone: no `diagnoseAfter` 1 ms or
  `failAfter` 2 ms, no `LIMEN_CRITERIA_MINUTE_MS`, no `Date.now()` back-dating, no settle tolerance.
- **A threshold, the settle and a Check's limit fire only after the test's move passes them.** Every test project's clock
  stands, so the 2 h failAfter and the one-minute limit pass only by the move. The in-process tests read the thresholds
  and the settle on a manual clock that never moves: the settle test reads 30 000 ms left at 30 s and 0 at 60 s.
- **Timings after the change** (`targeted.out`): the failAfter test 2.8 s (22.7 s failed before), the Check's limit 4.2 s,
  Decision 1's grace test 3.7 s, the Check whose clock fails 3.5 s, the seat queue test 1.8 s.
- **No test of this ticket sleeps or retries.** They wait on file events (`until`, `within`), the record, the log, the
  tests' systemctl log and `waitJob`; T-31's scan passes inside `test/structure.test.ts`.

## Unmeasured

- `unmeasured` (M-10): the waiting this ticket removes from the suite (the failAfter test's real bound, about 1.2 s of
  Check limits, and the start-queue tests' Date-based thresholds). M-10, the gate's run time at the stage's close, is
  the measure.

## Deviations from the ticket

1. **Files outside the inventory's list for this part**: `src/runtime/queue-report.ts` (open point 2),
   `src/runtime/wrapper.ts` (passes its clock to the queue), `test/test-project.ts` (Decision 2's gate file and
   `clockNow`), `test/cli/seat-queue.test.ts`, `test/runtime/queue-reading.test.ts` and `docs/jobs.md` (Decision 2).
2. **`test/structure.test.ts` → `READ_WAITS` gains `src/clock.ts`.** `limen seat queue` now imports the clock module,
   whose `heldWithin` holds a `setTimeout` in a promise, so T-04's import walk found an unlisted wait. The report reads
   only the clock's `now`, a file read with no wait, and the entry says so. The alternative, reading the clock file
   outside `src/clock.ts`, would copy the clock's policy into a second module (T-25).
3. **A Check whose limit's clock fails gets no result** (open point 1, as I proposed it): the scope ends at once with no
   TERM, since the grace would run on the same broken clock, and the ID's reason goes into the run's `reason`, which the
   job's wake names, so the run is `not run` unless another result failed. Only AC-1 is asserted in its test: the gate
   after it may end by itself before its own limit's failure is read, so it may or may not get a result.
4. **The Check's limit counts from before its scope starts**, so the scope's start, within its 10 s bound, counts toward
   the limit, as it already counted toward the result's `ms`. Without it the Check's own files would be no sign that the
   limit is armed.

## Open points

1. `limen status`'s "waiting …" (`src/job/listing.ts:252`) and the footer's "queued …" (`src/project/owner-view.ts:273`)
   still compare `queued.since` with `Date.now()`, so in a test project they show the wait plus the test's age (open point
   4 of the BLOCKED reply). No test reads them on a wrapper's stamp.
2. `queuedLine`'s 10 s bound (`src/runtime/start-queue.ts`, spawn's wait for the first decision) stays on `Date.now()`;
   no source names it for this part.
3. The tests with `[timeout: 1m]` pass at the start commit under the suite's 180 s timeout (Fails before), so
   `fails-before.mjs` at that timeout would see them pass; the in-tree runs above used a 30 s timeout.
4. Review round 1, note 4 (guessed, tests only; D-092): on a test clock that fails while a job is queued, `pollQueue`
   throws and `leaveQueue` in its `finally` calls `stampOn(clock)` unguarded, so a second clock error replaces the
   first (`src/runtime/start-queue.ts:121`, `:227`); `systemClock` never throws. Notes 1–3 went to R-266 (its
   Decision 2).
