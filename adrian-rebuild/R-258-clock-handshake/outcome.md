<!-- PL: Wynik R-258 (18.12, przy ce2fbe9a, szkic implementera): nowy moduł src/clock.ts z typem Clock (now, after,
sleep), zegarem maszyny i zegarem pliku, który w trybie testowym wskazuje pokrętło LIMEN_CLOCK; ProxyClock proxy
egress jest teraz tym typem. Każdy projekt testowy ma plik zegara z czasem swojego utworzenia i pomocnika advanceClock,
a oczekiwanie spawnu i continue na handshake wrappera liczy 10 s na zegarze procesu, więc pod obciążeniem bramki nie
mija. Nowe testy padają przed zmianą (brak modułu, rejestr pokręteł, granica handshake'u); bramki ani fails-before nie
uruchamiano (D-161 (a)). -->

# R-258 outcome

## What was done

1. **The clock module** (Change 1, `src/clock.ts`, new). One type `Clock`: `now()` in epoch milliseconds,
   `after(ms, run)` returning its cancel, and `sleep(ms, signal?)`, which every clock builds on its own `after`
   (`clockOf`) and which rejects with the signal's reason on an abort. `systemClock` is `Date.now()` and Node's timers.
   `fileClock(file)` reads the file's number as now on each call; `after` arms a timer at the file's number plus `ms`,
   watches the file's folder (`fs.watch`, the file's name or a null name only) while a timer is pending, fires the due
   timers earliest deadline first on each event, and closes the watch when the last timer fires or is cancelled; a
   microtask reads the file once more after each arming, since a rewrite between the reading and the start of the watch
   raises no event. A file that cannot be read, or holds no whole number of at most 15 digits, is `BAD_DATA` naming the
   file (the content through `checkValue` and `matching` of `src/boundary.ts`); a failed watch ends the process with
   `SYSTEM_FAILED` naming the file. `processClock()` gives a process its clock: `fileClock` of the knob in test mode,
   `systemClock` otherwise.
2. **`ProxyClock` becomes `Clock`** (Change 1, `seat/egress-proxy.ts`): the type and its `SYSTEM_CLOCK` leave; the
   proxy's input takes a `Clock` and its start hands it `systemClock` (never `processClock`, so the seat's proxy reads
   no knob). The proxy's tests hand it the manual clock of `test/manual-clock.ts` (new), which replaces their local
   `fakeClock`; they fire due timers earliest first, where `fakeClock` fired them in arming order, and all 21 still pass.
3. **The knob** (Change 2, `src/config.ts:210`): `LIMEN_CLOCK`, kind `test`, with the ticket's `carries` text and a
   comment that it stays a test knob, as `LIMEN_STOP_GRACE_MS` and `LIMEN_CRITERIA_MINUTE_MS` do, because test mode
   alone reads it. `test/config.test.ts`: the inventory lists it with a sentence; the spawner fixture `SPAWNER` holds it
   and `TESTS_ONLY` lists it, so the A-004 tests show it reaching a job's wrapper and engine only in the spawner's test
   mode (dropped outside it), and the T-03 coordinator test and the research run's test show it reaching neither.
4. **Every test project runs on a frozen clock** (Change 3, `test/test-project.ts`): `projectClock` writes
   `<project>/clock/now` with `Date.now()` at the project's creation, in a folder of its own so the watch meets no other
   file; `LIMEN_CLOCK` names it in the project's environment; `advanceClock(project, ms)` rewrites it with `atomicWrite`
   (`src/atomic-write.ts`). `test/test-project.test.ts` tests both (the creation time between two readings of
   `Date.now()`; the advance by 250 ms under a new inode). The test project's helpers import nothing from
   `src/clock.ts`, so they load at a commit before it.
5. **The handshake on the clock** (Change 4, `src/job/spawning.ts:1802`): `waitForHandshake(jobDir, wrapper, clock =
   processClock())` arms `clock.after(HANDSHAKE_MS, …)` at its start, before its first await, and loops while that timer
   has not fired and the wrapper has not ended; the 20 ms re-read of the record and the watch of the wrapper's end stay
   real, and the timer is cancelled on every way out (`finally`), so a file clock's watch ends with the wait. The `bound`
   argument is gone; the message says "within 10 s" from `HANDSHAKE_MS`, which stays 10 000; after it, TERM, 1 s, KILL
   as before. `continue` (`src/job/continuation.ts:900`) calls it unchanged. `test/job/spawning.test.ts:684` hands a
   manual clock: at 9 999 ms the one pending deadline is 10 000 and the record still reads `starting`; at 10 000 the wait
   fails `WRAPPER_NOT_READY` naming 10 s, with the job `failed`, kind `launch`.
6. **No knob reaches the seat's runs** (Change 5), D-277's form, the code path:
   - `processClock` (`src/clock.ts:144`) reads the knob only through `testKnob` (`src/config.ts:359`), which returns
     undefined unless the process's own `LIMEN_TEST_MODE` is `1`; it then returns `systemClock`. Test "T-03: a process
     whose environment names a clock file runs on the machine's clock outside test mode, and on that file in test mode"
     (`test/clock.test.ts:174`) holds it for `LIMEN_TEST_MODE` unset, `""`, `"0"` and `"true"`, in-process, waiting
     for nothing.
   - A job's wrapper, its engine and its criteria runner's commands carry the knob only from a spawner in test mode
     (`passes` `src/config.ts:809`, `wrapperEnvironment` `:835`, `criteriaEnvironment` `:889` built on it); the
     coordinator's environment holds no `LIMEN_` name but its session marker (`coordinatorEnvironment` `:792`), and a
     research run's none (`researchEnvironment` `:672`): the `test/config.test.ts` tests of item 3.
   - No seat unit, start script, hook or `bin/` file sets test mode: AC-4's `git grep` exits 1. The seat's egress proxy
     takes `systemClock` directly.
7. **`test/cli/spawn.test.ts`**: `PROJECT_NAMES`, the test project's environment names a job's engine gets in test mode,
   lists `LIMEN_CLOCK` (deviation 1).

## Fails before

The implementer's in-tree run, with the new and changed test files and `test/test-project.ts` in place and `src/` and
`seat/` still at `ce2fbe9a` (no file of them changed yet):
`TMPDIR=<gate TMPDIR> node --test --test-reporter=spec test/clock.test.ts test/config.test.ts test/job/spawning.test.ts
test/seat/egress-proxy.test.ts` → exit 1, tests 73, pass 68, fail 5:

```
✖ test/clock.test.ts
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '<repo>/src/clock.ts' imported from <repo>/test/clock.test.ts
✖ the registry holds every name of R-015's inventory with the kind it gives, and no other name
  -   LIMEN_CLOCK: 'test',
✖ A-004: in its spawner's test mode a job's wrapper gets the knobs, the marker and the tests' Node and git names too
✖ A-004: a job's engine gets the wrapper's names without the wrapper's transport and Herdr names, in and out of test mode
  (each: the expected names hold 'LIMEN_CLOCK', which that code's allow-list drops as an unregistered name)
✖ WRAPPER_NOT_READY: a wrapper still starting when the clock passes 10 s fails naming the bound, not the end of Limen's own TERM
  + actual - expected
    [
  +   [],
  -   [
  -     10000
  -   ],
      'starting'
    ]
```

The handshake test fails on its mechanism: `test/manual-clock.ts` imports only the type of `src/clock.ts`, so
`test/job/spawning.test.ts` loads at `ce2fbe9a`, where the clock handed as the old `bound` arms no timer. The proxy's
21 tests pass there (the manual clock is a `ProxyClock` too); so do the two tests of `test/test-project.test.ts`, which
test a helper of `test/`.

**The T-03 test fails if the knob is read without test mode.** A one-off mutation of `src/clock.ts`,
`testKnob("LIMEN_CLOCK")` → `process.env.LIMEN_CLOCK`, restored after (the text compared equal):
`node --test --test-name-pattern="T-03: a process whose environment names a clock file" test/clock.test.ts` → exit 1,
`actual: [ [ false, false, false, false ], 1000 ]`, `expected: [ [ true, true, true, true ], 1000 ]`.

**The exit tests fail if the watch outlives the last timer.** A one-off mutation of `fileClock`'s `settle` without
`watcher?.close()`, restored after (compared equal): `node --test --test-timeout=20000 --test-name-pattern="exits by
itself" test/clock.test.ts` → exit 1, both tests "test timed out after 20000ms".

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-258.fails` → exit 0; at `ce2fbe9a` with this ticket's new and changed test files, tests
259, pass 253, fail 6, in `test/cli/spawn.test.ts`, `test/config.test.ts`, `test/job/spawning.test.ts`,
`test/seat/egress-proxy.test.ts`, `test/test-project.test.ts` and `test/clock.test.ts`: the five tests above, and
"A-004: a spawn from an environment with a token and LIMEN_COORDINATOR starts an engine with only the list's names and
Limen's, and its log names the dropped ones" (`test/cli/spawn.test.ts`), whose copied `test/test-project.ts` sets
`LIMEN_CLOCK`, a name the code at `ce2fbe9a` does not register and so drops and logs. The main session's gate on this
tree: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-258.gate` → exit 0 (4589 of 4589, tools
873 of 873).

## Proof

Each command from the repository root after the change; test runs with `TMPDIR` set to the gate's private TMPDIR
(`adrian-rebuild/tools/gate-env.mjs`). The full gate and `fails-before.mjs` are the main session's (D-161 (a)).

- AC-1: `node --test test/clock.test.ts test/config.test.ts test/job/spawning.test.ts test/seat/egress-proxy.test.ts` →
  exit 0, tests 82, pass 82.
- AC-2: `git grep -n -F 'bound = HANDSHAKE_MS' -- src` → exit 1.
- AC-3: `git grep -n -F 'process.env.LIMEN_CLOCK' -- src seat hook bin` → exit 1. `src/clock.ts` is untracked until the
  commit, so `git grep` does not read it; `grep -rn -F` of the same text over the working tree's `src seat hook bin` →
  exit 1 too, as for AC-2 and AC-4.
- AC-4: `git grep -n -F 'LIMEN_TEST_MODE' -- seat bin hook` → exit 1.
- AC-5: `node --test test/structure.test.ts` → exit 0, tests 125, pass 125 (T-31's scan of real waiting among them).
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src seat test` → exit 0.
- `node --test test/test-project.test.ts` → exit 0, tests 14, pass 14.
- Once each, since the change reaches every spawn of a test project: `node --test test/cli/spawn.test.ts` → exit 0, tests
  172, pass 172; `node --test test/job/continuation.test.ts` → exit 0, tests 3, pass 3; `node --test
  test/cli/status.test.ts` (the file of R-252's `WRAPPER_NOT_READY`) → exit 0, tests 69, pass 69.
- `node adrian-rebuild/tools/check.mjs` → exit 0.
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

AC-8 (judgment):
- The clock's test fails before the change: the module does not exist (above).
- A spawn in a test project is not failed `WRAPPER_NOT_READY` while the clock stands: every test project's environment
  names its clock file, which stands at the project's creation; `spawn` and `continue` take `processClock()`, which in
  the project's test mode is that file's clock; a file clock's timer fires only once the file's number reaches its
  deadline (`test/clock.test.ts:38`, `:61`, `:77`); and the handshake's bound is a 10 000 ms timer on the clock it
  is given, not fired at 9 999, which fails naming 10 s once the clock passes it (`test/job/spawning.test.ts:684`).
  No end-to-end test advances a test project's clock under a waiting spawn (open point 2).
- No test of this ticket sleeps or retries: the new tests wait on a timer's callback, a file event, a child's stdout or
  its exit; T-31's scan passes.
- No knob of it reaches a seat run: item 6, and the mutation above.

## Unmeasured

- `unmeasured` (M-10): the end of `WRAPPER_NOT_READY` under the gate's own load. The failure came about once in many
  gate runs (R-252 Decision 1; R-161 Decision 3 records two more), so one run here shows nothing; no metric of
  `## Measurement` counts the gate's flaky failures, and M-10, the gate's run time at the stage's close, is the nearest.

## Deviations from the ticket

1. **`test/cli/spawn.test.ts` changes**, a file the ticket does not name: its `PROJECT_NAMES` lists the test project's
   environment whole, which Change 3 extends by `LIMEN_CLOCK`; without it "A-004: a spawn from an environment with a
   token and LIMEN_COORDINATOR …" fails.
2. **Two tests in `test/test-project.test.ts`** for Change 3's clock file and `advanceClock` (not in AC-1).
3. **`waitForHandshake`'s third parameter is the clock**, `clock: Clock = processClock()`, which Change 4's "hands a
   manual clock" needs. Its bound is a timer on the clock (`after`), not a deadline compared with `now()` at each
   re-read, so a manual clock shows it armed at 10 000 and not fired at 9 999, and a file clock reads its file only on
   its folder's events.
4. **The manual clock's `sleep` is its own**: `test/manual-clock.ts` imports only the type of `src/clock.ts`, so the
   test files that use it load at a commit before the module and fail there on their own mechanism; `src/clock.ts`'s
   `clockOf` stays private.
5. **A failed watch is `SYSTEM_FAILED`**, naming the file, not `BAD_DATA`: the ticket's `BAD_DATA` is for a clock file
   that does not read, and `failureOf` (`src/outcome.ts`) gives a system error that code.

## Open points

1. `fails-before.mjs` copies `test/test-project.ts` with `LIMEN_CLOCK` in every project's environment onto
   `ce2fbe9a`'s code, where the name is unregistered: guessed, not run, that `test/cli/spawn.test.ts` (a changed file)
   fails there beyond its own change, in tests that list the job's names or the log's dropped names, since that code's
   allow-list drops the name and logs it.
2. No end-to-end test of a spawn in a test project on its clock: a test cannot see when the CLI arms its handshake
   timer, so an advance could come before the arming, whose deadline would then lie 10 s past the advanced time, and the
   spawn would wait until the test's timeout. The end-to-end coverage is the suite itself: every spawn of every test
   project now waits on the project's clock (`test/cli/spawn.test.ts` 172 of 172 above).
3. `Clock.sleep` has no caller in `src/` yet; R-264–R-266 take it with the other limits.
