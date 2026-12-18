<!-- PL: Ticket R-258 (etap 9, pierwsza część podziału R-258 przez D-281): jeden zegar, który test przesuwa. Nowy moduł
`src/clock.ts` z typem `Clock`, knob testowy `LIMEN_CLOCK` wskazujący plik zegara, plik zegara w każdym projekcie testowym i
oczekiwanie spawnu na handshake wrappera na tym zegarze, więc żaden test nie pada już `WRAPPER_NOT_READY` pod obciążeniem
bramki. Pozostałe limity przechodzą na zegar w R-264, R-265 i R-266. Stan: napisany 18.12 przy `f1285a3d`, `ready`. -->

# R-258 One clock that a test drives: the module, its test knob, the test project's clock file and the spawn's handshake on it
Vision: V-9

## Problem

- D-278 (1) gave R-258 "Limen's own time limits on a clock a test can drive, the spawn's handshake bound included
  (R-246's note (1), R-252's item (4))"; D-281 split it by size along the code's seams (inventory
  `evidence/inventories/R-258.md` at `f3e37a0c`, §7). This part takes the clock and item (4) of R-082's note in
  `## Tickets`: "(4) R-252 Decision 1: the spawn's handshake bound (`HANDSHAKE_MS`, 10 s, `src/job/spawning.ts`) is
  such a limit too: under the gate's own load a test's first spawn failed `WRAPPER_NOT_READY` after 14.6 s (A-099's
  class), so the same clock or a bound a test sets covers it."
- The code at `f1285a3d` (unchanged since the inventory in these files):
  - `waitForHandshake(jobDir, wrapper, bound = HANDSHAKE_MS)` (`src/job/spawning.ts:1796`) sets
    `const deadline = Date.now() + bound` (`:1801`) and re-reads the job every 20 ms (`:189`); `HANDSHAKE_MS` is
    10 000 (`:191`). Its two callers (`spawning.ts:1297`, `src/job/continuation.ts:900`) pass no bound; only
    `test/job/spawning.test.ts:682` passes 300 ms, in-process. A spawn through `bin/limen` in a test project waits
    real time, and under the gate's load that time ran out (R-252 Decision 1; R-161 Decision 3 records two more).
  - No `Clock` exists in `src/`. The precedent is `seat/egress-proxy.ts`'s `ProxyClock = { now, after }` ("a test
    gives one whose time moves only when the test moves it") with `SYSTEM_CLOCK`.
  - Test knobs are read only in a process's own test mode (`testKnob`, `src/config.ts:341-354`), pass into a job only
    from a spawner in test mode (`passes`, `:801-808`), and never into the coordinator's environment (`:685-686`).
    `LIMEN_HANDSHAKE_MS` is a `removed` name (`:268-272`): R-015 removed the setting and R-161 kept "no knob comes
    back" (inventory §0.5).
- T-31 (3) asks for fake scenarios "on an artificial clock", T-31 (4) for no real waiting in tests; T-03 for one
  configuration module and a registry of every name with its kind.

## Change

1. **`src/clock.ts`.** One type `Clock` (T-25) with `now()` (epoch milliseconds), `after(ms, run)` (a timer that
   returns its cancel) and `sleep(ms, signal?)`, and one function that gives a process its clock: the system clock,
   or, in test mode with the knob of Change 2 set, a file clock. The file clock reads the file's number as now; it
   fires a timer once the file's number reaches the timer's deadline, due timers in deadline order, and it watches the
   file's folder only while a timer is pending, so a process with none can exit. A clock file that does not read in
   test mode is a named failure (`BAD_DATA`, naming the file), never the system clock (T-01). `seat/egress-proxy.ts`'s
   `ProxyClock` becomes this type (its tests keep passing); a manual clock for in-process tests lives in `test/`.
2. **The knob.** `LIMEN_CLOCK`, kind `test`, in `src/config.ts`'s table: "a file whose number is the tests' clock, in
   epoch milliseconds, which Limen's own time limits run on in place of the machine's". It is a test knob, though it
   affects when limits fire, because test mode alone reads it, as `LIMEN_STOP_GRACE_MS` and `LIMEN_CRITERIA_MINUTE_MS`
   are today (inventory §8 1); it reaches a job's wrapper and its criteria runner by the existing rules and the
   coordinator never.
3. **Every test project runs on a frozen clock.** `test/test-project.ts` writes a clock file holding the real time of
   the project's creation, sets `LIMEN_CLOCK` in the project's environment, and gives a helper that advances it by a
   number of milliseconds with an atomic rewrite (`src/atomic-write.ts`'s rule: no reader sees it empty).
4. **The handshake on the clock.** `waitForHandshake`'s deadline comes from the process's clock; its 20 ms re-read and
   its end on the wrapper's exit stay real. The optional `bound` argument goes; `test/job/spawning.test.ts:682` hands
   a manual clock and advances it past 10 s. The seat's bound stays `HANDSHAKE_MS`, 10 s (R-161's outcome); after it,
   TERM, 1 s, KILL as today.
5. **No knob reaches the seat's runs.** A test shows that a process with `LIMEN_CLOCK` set and test mode off runs on
   the system clock, at unit level so that it waits for nothing; `test/config.test.ts`'s knob lists take the new name;
   `outcome.md` names the code path that keeps the knob out of the seat (D-277's form).

## Out of scope

- The wrapper's limits and the TERM's grace (L1–L3, L5, L6): R-264. The start queue's thresholds and settle and a
  Check's limit (L7, L9, L10): R-265. The other limits tests wait out (M1–M6) and the scan of the class: R-266.
- The stall tick and the queue's poll (L4, L8) stay real polls with their knobs (D-281 (2)).
- The seat's handshake bound (R-161 Decision 1's 60 s): not applied, since no test reaches the seat's bound any more.

## Acceptance

- AC-1: `node --test test/clock.test.ts test/config.test.ts test/job/spawning.test.ts test/seat/egress-proxy.test.ts`
  → exit 0.
- AC-2: `git grep -n -F 'bound = HANDSHAKE_MS' -- src` → exit 1 (no match).
- AC-3: `git grep -n -F 'process.env.LIMEN_CLOCK' -- src seat hook bin` → exit 1 (no match).
- AC-4: `git grep -n -F 'LIMEN_TEST_MODE' -- seat bin hook` → exit 1 (no match).
- AC-5: `node --test test/structure.test.ts` → exit 0.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src seat test` → exit 0.
- AC-8 (judgment): the clock's test fails before the change (the module does not exist); a spawn in a test project is
  not failed `WRAPPER_NOT_READY` while the clock stands and fails naming 10 s once a test advances past it; no test of
  this ticket sleeps or retries (T-31); `outcome.md` shows that no knob of it reaches a seat run.

## Migration

None: no on-disk format, command or hook changes; the knob table gains one test knob.

## Risk

- A frozen clock that a test forgets to advance holds a limit until the test's own timeout, as the end gate does
  today; the handshake still ends as soon as the wrapper's process ends with the job starting.
- A file clock's watch that outlives its last timer would keep a process alive; the clock's test covers an exit with
  no timer pending.

## Rollback

`git revert $(git log --format=%H --grep='^R-258:' adrian-rebuild --)`.

## Decisions

1. (2026-12-18, settled by `limen-rebuild-128` under D-183 and D-186 from the inventory's §4; Adrian's to overturn) The
   design is the inventory's A with D's shape (§4.1): a clock module and one test knob naming a clock file, the limits
   taking a `Clock`, in-process tests handing a manual one; a fake-timers module through `NODE_OPTIONS` (B) loses on a
   seam invisible in `src/` and on Node's internal timers; shortened values (C) fail the row; per-limit gates (E) lose
   the amounts. The clock is frozen (§4.2 (a)), every test project has one (§8 7: the handshake's failure is
   suite-wide), a clock file that does not read in test mode is `BAD_DATA` (§4.4, T-01), and the module is
   `src/clock.ts` with `ProxyClock` folded in (§4.5).
