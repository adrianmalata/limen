<!-- PL: Ticket R-264 (etap 9, druga część podziału R-258 przez D-281): limity wrappera i okres łaski po TERM przechodzą na
zegar z R-258. Limit czasu joba, steer przy 80 %, okno stall, łaska TERM we wszystkich miejscach (wrapper, reaper, stop,
runner kryteriów, runner badań) i limit `--prepare`; knob `LIMEN_STOP_GRACE_MS` odchodzi, a testy przesuwają zegar zamiast
czekać 1–3 s; decyzja 3 bierze trzy uwagi recenzji R-258 o awariach zegara. Stan: napisany 18.12 przy `f1285a3d`,
`ready (D-281)`, po R-258. -->

# R-264 The wrapper's limits and the TERM's grace run on the clock
Vision: V-9

## Problem

- D-281 split R-258 by size (inventory `evidence/inventories/R-258.md` at `f3e37a0c`, §7, part P2). This part takes
  item (1) of R-082's note in `## Tickets` for the wrapper: "(1) Tests wait out Limen's own wall-clock limits shortened
  by knobs (`toolStall` "1s", `LIMEN_STALL_TICK_MS`, a worker's `timeout` "1s", a `--prepare` limit of 1 s,
  `LIMEN_STOP_GRACE_MS`, …): an injectable clock in `src/runtime/wrapper.ts`, … removes them."
- The limits (inventory §1.2, at `f3e37a0c`; these files are unchanged since):
  - L1, the job's time limit: `setTimeout` at `src/runtime/wrapper.ts:592-595`, `engineTimeout` `:427-433` (a group
    deadline by `Date.now()`, also `:177`); the research runner's route timeout `src/research/engine-run.ts:539`.
  - L2, the deadline steer at 80 %: `wrapper.ts:599-606`; the research runner's `:572-579`.
  - L3, the stall window: `src/runtime/stalled-tool.ts:28-30`, `:109-125`; `wrapper.ts:586`, samples timed by
    `performance.now()` (`:1023`).
  - L5, the TERM's grace: `stopGraceMs` (`src/runtime/reap.ts:395-398`, knob `LIMEN_STOP_GRACE_MS`), used at
    `wrapper.ts:292-298`, `:625` with `settledBy` `:1080-1087`, `reap.ts:293`, `:350`, `src/job/stopping.ts:157`,
    `src/job/criteria-runs.ts:469`, `engine-run.ts:539`.
  - L6, the `--prepare` limit: `child_process.spawn`'s `timeout` (`src/runtime/job-setup.ts:50`), whose timer is
    inside Node, where no clock of Limen's reaches; message `:62-63`.
- The tests that wait them out (inventory §1.4 A): `test/runtime/wrapper.test.ts` (the tests at `:594`, `:628`,
  `:659`, `:740`, `:835`, `:852`, `:889`, `:1013`), `test/hook/wake.test.ts:1955`, `test/cli/spawn.test.ts:131`,
  `test/runtime/job-setup.test.ts:63`, `test/runtime/reap.test.ts:236` and `:252`, `test/cli/stop.test.ts:208`,
  `test/job/criteria-runs.test.ts:183` (its grace) and `:291`, `test/research/engine-run.test.ts:261` and `:269`:
  about 18 tests and 20 s of summed waiting, each a race on a loaded machine. `wrapper.test.ts:1013` relies on Node
  running the steer's timer before the timeout's (`:1010-1012`).

## Change

1. **L1, L2 and the research runner's timeout and steer** run on the process's clock (R-258's `Clock`), the group
   deadline included; in-process tests hand a manual clock.
2. **L3**: the stall window passes by the clock: a sample's time for the window comes from the clock, so on a frozen
   clock no job stalls until a test advances past the window. The peak CPU share keeps real intervals (Decision 1).
3. **L5 at every site**: the wrapper's forwarded TERM, the exhaustion's `settledBy`, the reaper, `limen stop`, the
   criteria runner and the research runner wait the grace on the clock; `stopGraceMs` returns the 10 s constant, and
   `LIMEN_STOP_GRACE_MS` becomes a `removed` name whose replacement is the clock (as `LIMEN_JOB_AGENT_DIR`,
   `src/config.ts:285-289`), so `limen status` names it where an environment still sets it.
4. **L6**: the `--prepare` command's limit is a clock timer that sends `SIGTERM` (`spawn`'s default `killSignal`) and
   sets a flag that replaces `Date.now() - start >= timeoutMs`; the log line "prepare failed: timed out after N s"
   stays.
5. **The tests** of Problem advance the clock past the limit in place of a short value: no worker `timeout` of "1s"
   to "3s", no `toolStall` "1s" or "2s", no `prepare` "1s", no `LIMEN_STOP_GRACE_MS`; each limit at its default. The
   order of steer and timeout in `wrapper.test.ts:1013` becomes the test's, by two advances. `wake.test.ts:1955` keeps
   its one-wake-per-end assertions.

## Out of scope

- The stall tick (L4) stays a real poll with `LIMEN_STALL_TICK_MS` (D-281 (2)); the tests at `wrapper.test.ts:917` and
  `:945` keep it.
- A Check's limit (L7) and the queue (L8–L10): R-265. M1–M6 and the scan: R-266. The reaper's KILL wait (`KILL_WAIT_MS`,
  1 s) and its 100 ms poll, which no test waits out.

## Acceptance

- AC-1: `node --test test/runtime/wrapper.test.ts test/runtime/job-setup.test.ts test/runtime/reap.test.ts
  test/cli/stop.test.ts test/job/criteria-runs.test.ts test/research/engine-run.test.ts test/cli/spawn.test.ts
  test/hook/wake.test.ts test/config.test.ts` → exit 0.
- AC-2: `git grep -n -F 'LIMEN_STOP_GRACE_MS' -- test ':!test/config.test.ts'` → exit 1 (no match; Decision 4).
- AC-3: `git grep -n -E '(toolStall|prepare): "[0-9]+s"|workerTimeout\(p, "[0-9]+s"\)' -- test` → exit 1 (no match).
- AC-4: `git grep -n -F 'timeout:' -- src/runtime/job-setup.ts` → exit 1 (no match).
- AC-5: `node --test test/structure.test.ts` → exit 0.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src test` → exit 0.
- AC-8 (judgment): each rewritten test fails at the start commit with its short value removed (the implementer's
  in-tree run, D-276 (4)) and passes after; a limit fires only after the test's advance passes it and not before; no
  test of this ticket sleeps or retries (T-31); the peak share's test still reads a real rate.

## Migration

None: no on-disk format, command or hook changes; one test knob becomes a `removed` name.

## Risk

- A test that waits for a job's end that only a limit gives now waits until the test's own timeout unless it advances
  the clock; the gate shows any such test.
- The grace on the clock at the seat is the system clock, so the seat's 10 s are unchanged.

## Rollback

`git revert $(git log --format=%H --grep='^R-264:' adrian-rebuild --)`.

## Decisions

1. (2026-12-18, settled by `limen-rebuild-128` under D-183 and D-186; Adrian's to overturn) The peak CPU share keeps
   real time between samples, and only the stall window uses the clock: a share is CPU time over wall time, so a clock
   interval would make it meaningless and, on a frozen clock, a division by zero in every test project's running job;
   the inventory's §4.3 recommended one clock for both as the simpler model, which this departs from for that reason.
2. (2026-12-18, settled as 1) The criteria runner's grace moves here with every other site of L5, not in R-265, so that
   `LIMEN_STOP_GRACE_MS` leaves in one ticket.
3. (2026-12-18, R-258's review round 1 notes 1, 2 and 4, settled by `limen-rebuild-128` under D-092 and D-183; Adrian's
   to overturn) This ticket also takes: (a) a failure of the file clock raised in a timer callback, a watch callback or
   the watcher's `error` listener (`src/clock.ts`) reaches the failure path of the timer's owner, the wrapper's
   included, as a named failure with its final line (T-01, T-02), never a Node uncaught exception; (b)
   `waitForHandshake` (`src/job/spawning.ts`) arms its timer inside its `try`, so a clock that cannot be read still
   ends the launched wrapper with TERM, 1 s, KILL; (c) `test/manual-clock.ts` builds its sleep from `src/clock.ts`
   instead of a copy, since `fails-before.mjs` now copies tests over a HEAD that has the module.
4. (2026-12-18, the implementer's `BLOCKED`, settled by `limen-rebuild-128` under D-183, a criterion that contradicted its
   own Change; Adrian's to overturn) AC-2 read "no file of `test/` names `LIMEN_STOP_GRACE_MS`", which Change 3's
   `removed` entry forbids: `test/config.test.ts`'s inventory test lists every registry name literally, and its
   replacement map names each `removed` name's replacement, as it does `LIMEN_HANDSHAKE_MS`. AC-2 means that no test
   sets the knob, so it excludes `test/config.test.ts`; the name stays there in the `removed` list and the replacement
   map. Rejected: no registry entry (`limen status` would no longer name a stale setting); a split spelling that only
   passes the grep. The same correction goes to R-265's and R-266's AC-2.
5. (2026-12-18, review round 1, FAIL; the findings to fix, for a fresh implementer; settled by `limen-rebuild-128` under
   D-183, Adrian's to overturn)
   (a) Finding 1, blocking: the grace tests at `test/runtime/wrapper.test.ts:769`, `test/cli/stop.test.ts:216` and
   `test/job/criteria-runs.test.ts:298` each fail at `a4433467` and prove that their grace runs on the clock: after the
   TERM's sign (the wrapper's "SIGTERM received" line, the stop's terminal record, the run's end gate) the test breaks
   the test project's clock file and asserts that grace's clock-failure side failure, and the path that advances past
   10 s stays where it proves the KILL; no real wait (T-31). The implementer's in-tree run at `a4433467` shows each
   failing.
   (b) Note 2: a clock that fails during a criteria run's grace still ends the Check's scope (`platform.endScope` runs
   whatever the grace's sleep does), with a test.
   (c) Note 3: a test of the clock-failure path (`manualClock().fail` or a broken clock file) at each of this ticket's
   other sites: the reaper's grace, the `--prepare` limit and the research runner's limit and grace; the egress proxy's
   four timers go to `outcome.md` → Open points.
6. (2026-12-18, round 2's deviation 8, settled by `limen-rebuild-128` under D-183 as R-264's deviation 6 of round 1 was;
   Adrian's to overturn) A clock that fails during a criteria run's grace ends the Check's scope, keeps the Check's
   timed-out result and writes one line naming the clock's failure in the job's log; it does not reject the run, since
   nothing reads the runner's output and a rejected run would stay pending until the sweep with its result lost.
