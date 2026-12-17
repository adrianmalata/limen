<!-- PL: Ticket R-246 (etap 9, część R-083 według D-270): w testach nie ma prawdziwego czekania. `waitJob` czeka też na
zwolnienie blokady joba, więc `lockReleased` i jego wywołania znikają; skan T-31 (4) w `test/structure.test.ts` liczy
czekanie według definicji z §4 pkt 4 inwentarza R-083 i trzyma zero poza helperami `test/plant.ts`, które czekają na
prawdziwe procesy z założenia. Ticket bierze też uwagi z recenzji R-241–R-245: jedna definicja na nazwę (`fresh`,
`ended`, `HELD`/`OPEN`, `occurrences`, fałszywe Herdry), `release()` bez nieograniczonego otwarcia FIFO i granica
dla `heldCoordinator`. Zmienia tylko `test/`. Stan: napisany 16.12 przy `92767a73`; 17.12 w nocy Decyzja 4 (D-276):
jednorazowy błąd sprzątania testu wake w przebiegu `fails-before` to znalezisko A-118 i ticket R-252, a ticket idzie
do recenzji. -->

# R-246 No real waiting in tests: `waitJob` waits for the lock, and a scan holds the count at zero
Vision: V-9

## Problem

- T-31 (`taste.md`): "The author's suite stays (the real `bin/limen`, git and processes, a deterministic fake with no
  waiting, z. 41). … (4) A scan: no real waiting in tests." Check: "a scan for waiting in `test/`". T-25: one
  definition for one thing.
- D-115 (3): "T-31 (4), the scan for real waiting in tests, is R-083's (its definition over the whole of `test/` and
  its count at zero); until then the reviewer's question of T-31 covers new tests."
- D-270, quoted from `plan.md`: (1) "R-246 (M) `waitJob` waits for the lock and T-31 (4)'s scan holds zero, after
  R-241–R-245"; "Each part's `ticket.md` names the notes of `## Tickets` that §7 maps to it". (2) (a) "T-29 (5), one
  opening line, binds the files the notes name and every file a part writes or moves". (3) "Its technical choices §4
  1–8 stand as recommended"; "4 and 5 R-246's `ticket.md` settles from the facts (a test that holds a job's lock
  while it waits, and a deterministic proof of the race)".
- `evidence/inventories/R-083.md`:
  - §7, row R-246: "`test/plant.ts` (`WAITER`, `lockReleased` gone), `plant.test.ts`, 12 `lockReleased` callers,
    `runtime/wrapper.test.ts`, `runtime/start-queue.test.ts`, `cli/stop.test.ts`, `fake-engine.mjs:731`,
    `test/structure.test.ts` (T-31 (4) scan) | N2, N4 (scan), N6 (`waitJob`)".
  - §4 item 4: "**Real waiting, defined** as (A)–(C) of §1.3 plus any import of `timers/promises`; bounds (D) allowed
    only through `within`; FIFO gates (E) allowed when their writer is the test and the wait is under
    `until`/`within` or a test signal; (F)–(H) are no waiting." §1.3's classes: (A) time passes by design (a sleep);
    (B) a poll loop on an interval; (C) a busy spin with no bound; (D) a timer that only bounds a wait; (E) a FIFO gate
    released by a write; (F) a FIFO with no writer as a fixture of a read that must not wait; (G) idle child processes
    as live stand-ins; (H) not time: microtask turns, a concurrent loop, mocked timers.
  - §4 item 5: "**`waitJob` waits for the lock** in `WAITER` (pass `lockPath({ folder: dir })` as an argument, no new
    literal …), then `lockReleased` goes and its 12 callers lose the second call. Risk: a test that holds a job's
    lock while calling `waitJob` would block (open point 4)."
- The notes this ticket takes (`plan.md` → `## Tickets`, verbatim in the inventory's §0.2 for N2, N4, N6):
  - N2 (D-115 (3)): "T-31 (4)'s scan for real waiting in tests … defines real waiting over the whole of `test/` (the
    author's `waitJob`, `within` and `until` wait on real processes by design, which T-31 keeps) and brings its count
    to zero."
  - N4 (R-111 OP 9): "the A-089 test releases its held settle by writing a FIFO …, which blocks with no bound of its own
    if the engine died after its sends; the scan of waiting in tests (T-31 (4)) covers it."
  - N6, the `waitJob` part: "`waitJob` (`test/plant.ts`) … returns once the record is terminal and its wrapper
    exited, before the criteria runner, which writes the run's outcome under the job's lock, releases that lock …;
    R-083 … makes `waitJob` itself wait for the lock."
  - R-241's note: "the plant's fake Herdr (`HERDR_FAKE`, `test/plant.ts`) writes its state file through a rename but
    does not serialize a read-modify-write, while its comment since R-241 says it handles concurrent calls; and two
    other fake Herdrs remain, `TAB_HERDR` in `test/cli/spawn.test.ts` and the doorbell's in `test/cli/github.test.ts`.
    R-246 … makes the comment say what the fake does (or serializes it) and folds the two into `herdrFake`."
  - R-242's note: "the plant's `release()` writes `fake-gate` with a write-only open that blocks with no bound if the
    fake engine died …, the class of N4 that R-242 bounded for `hold-gate` by an `r+` open; `HELD` and `OPEN` stand
    in both `test/hook/wake.test.ts` and `test/cli/spawn.test.ts`; `sleptOnce` bounds a wait by `spawnSync`'s
    `timeout`, which §1.3's classes of the R-083 inventory do not name; and the readers of files a fake appends to
    outside a wait (`requests()` of `fetch.jsonl`, the Herdr reader of `test/cli/spawn.test.ts`, the engine's
    `.jsonl` readers of `test/hook/wake.test.ts`) could read through `endedLines`. R-246 settles each with its scan of
    waiting."
  - R-243's note: "`occurrences` names two functions, the export of `test/plant.ts` (a marker's count in a text) and a
    local one of `test/structure.test.ts` with another signature; and `runCoordinator` (`test/plant.ts`) bounds a
    coordinator session's run by `spawnSync`'s `timeout`, as `sleptOnce` does. R-246 … gives each name one function
    and settles the bound with its scan of waiting."
  - R-244's note: "`heldCoordinator` (`test/cli/group.test.ts`) waits for the coordinator session's exit with no bound
    of its own, as s8's story did; only the test's timeout ends it. R-246 settles it with its scan of waiting."
  - R-245's note: "`test/cli/continue.test.ts` defines `ended(p, id, signal)`, the same wait as `jobEnded` of
    `test/plant.ts`, and `fresh(t)` (a plant removed after its test) stands in eight test files … R-246 … gives each
    one definition in `test/plant.ts`."
- At `92767a73`:
  - `test/plant.ts:97-146` `WAITER` (a watch of the job folder, a 1 s re-check, a 50 ms poll while the wrapper's pid
    lives or a criteria run or a filing is `pending`); it never reads the lock. `:1461` `waitJob` (`spawnSync` with
    `timeout: WAIT_MS`); `:1486` `lockReleased` (`until` the lock is gone). `src/lock.ts:114` `lockPath`: a folder's
    lock is `<folder>/.lock`, inside the folder `WAITER` watches.
  - `lockReleased` callers: `test/cli/abandon.test.ts` 3, `continue` 8, `group` 6, `land` 5, `spawn` 9,
    `test/cli/stop.test.ts` 2, `test/job/landing.test.ts` 4, `test/job/spawning.test.ts` 2, `test/old-names.test.ts` 3,
    `test/registry.test.ts` 2 (`git grep -c`, imports included).
  - Open point 4, searched: the tests that hold a job folder's lock (`test/cli/seat-sweep.test.ts:1290`,
    `test/cli/ticket.test.ts:1235`) run one Limen command under it with `LIMEN_LOCK_WAIT_MS` cut, and none calls
    `waitJob` inside the lock; the other `withLock` calls of `test/` hold no job folder's lock.
  - Real waiting by §4 item 4, outside `WAITER`, `until` and `within`: `timers/promises` imported by
    `test/plant.ts:42` (cleanup's `delay(STOP_CHECK_MS)`, `:1276`), `test/runtime/start-queue.test.ts:11` (`BOUND_MS`
    races, `:42`, `:381`) and `test/runtime/wrapper.test.ts:18` (`ended`'s loop, `:114-121`); `test/fake-engine.mjs:731`
    (20 ms after each cut piece of a line); `test/runtime/wrapper.test.ts:826` (a `setInterval`); `test/cli/stop.test.ts:87`
    and `test/plant.ts:515` (`setTimeout` bounds); `test/plant.ts:2316` (the fetch sink's `delayMs`, which no test sets).
    s8's 12-second hold, its spin and `hook/group-peer.test.ts`'s delays are gone (R-244), as are `hook/wake.test.ts`'s
    local `until` (R-242) and s9's `survivors` (R-245).
  - `test/plant.ts:1968` `release()` writes `fake-gate` with `writeFile` (a write-only open).
  - Duplicates: `HELD`/`OPEN` `test/cli/spawn.test.ts:1152-1153` and `test/hook/wake.test.ts:1991-1992`; `TAB_HERDR`
    `test/cli/spawn.test.ts:2276`; `fresh(t)` in `test/cli/ask.test.ts`, `land`, `replay`, `seat-sweep`,
    `test/job/criteria-runs.test.ts`, `test/job/filing.test.ts`, `test/runtime/pruning.test.ts`, `test/runtime/retiring.test.ts`;
    `ended` `test/cli/continue.test.ts:69`; `occurrences` `test/plant.ts:2010` and `test/structure.test.ts:179`;
    `sleptOnce` `test/hook/wake.test.ts:2105`; `runCoordinator` `test/plant.ts:1228`; `heldCoordinator`
    `test/cli/group.test.ts:1690` (`await exited` with no bound).
  - `test/structure.test.ts` holds no scan of waiting (`git grep -n 'T-31' -- test/structure.test.ts` finds none).

## Change

1. **`waitJob` waits for the lock (N6).** `WAITER` also waits until the job folder's lock, passed as an argument from
   `lockPath`, is gone; the check that decides the wait's end is a function a test can call in-process (Decision 2).
   `lockReleased` and every call of it go.
2. **The scan of T-31 (4) (N2, N4).** A test of `test/structure.test.ts` counts real waiting over the whole of `test/`
   by the inventory's §4 item 4 and asserts zero; the kept helpers of `test/plant.ts` (`WAITER`, `until`, `within`
   and the process waits of Decision 1) are its only listed exceptions, each with its reason. A fixture test shows each
   counted form counted and each allowed form not.
3. **Each counted site goes** (the list of the facts above): a bound through `within` or a test's signal, a poll of a
   process through the plant's process wait, a fixed pause through an event the test can observe, and
   `timers/promises` imports go. The fetch sink's unused `delayMs` goes.
4. **FIFO gates (N4, R-242's note).** `release()` opens `fake-gate` so that the write cannot block without bound when
   the fake engine died (the `r+` form R-242 gave `hold-gate`); `heldCoordinator`'s wait for the session's exit is
   bounded by its test (R-244's note).
5. **One definition per name (T-25; the notes of R-241, R-242, R-243 and R-245).** `fresh`, `HELD`/`OPEN` and the
   wait of `continue`'s `ended` (as `jobEnded`) are defined once in `test/plant.ts`; `occurrences` names one function;
   `TAB_HERDR` and the doorbell's fake Herdr fold into `herdrFake`, whose comment says what it does with concurrent
   calls (or it serializes them); the readers of files a fake appends to read through `endedLines`.
6. **Openings (T-29 (5), D-270 (2) (a)).** Every test file this change writes opens with one comment line on what it
   tests.

## Out of scope

- Any change in `src/`, `hook/`, `bin/` or `seat/`; a wait that only a change there could remove is named in
  `outcome.md` and goes to the notes of R-082.
- The splits and openings of R-248; the success tests of R-247.

## Acceptance

- AC-1: `node --test test/structure.test.ts test/plant.test.ts` → exit 0.
- AC-2: `node --test test/runtime/wrapper.test.ts test/runtime/start-queue.test.ts test/cli/stop.test.ts test/fake-engine.test.ts` → exit 0.
- AC-3: `node --test test/cli/abandon.test.ts test/cli/continue.test.ts test/cli/group.test.ts test/cli/land.test.ts test/cli/spawn.test.ts` → exit 0.
- AC-4: `node --test test/job/landing.test.ts test/job/spawning.test.ts test/old-names.test.ts test/registry.test.ts test/hook/wake.test.ts test/cli/github.test.ts` → exit 0.
- AC-5: `git grep -n -e 'lockReleased' -e 'timers/promises' -e 'TAB_HERDR' -e 'delayMs' -- test` → exit 1.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings test` → exit 0.
- AC-8 (judgment): the scan follows §4 item 4 and lists only the kept helpers, each with its reason; the test of
  Decision 2 fails against `92767a73`'s waiter (the implementer's run in `outcome.md`); no test lost an assertion; every
  file the change writes opens with one line on what it tests (T-29 (5)).

## Migration

None: only tests change.

## Risk

- A wait through `until` re-checks once a second when no file event comes, so a process wait moved there could slow
  the gate; Decision 1 keeps the process waits on the plant's own poll.
- A test that holds a job's lock while calling `waitJob` would block until `WAIT_MS`; none does (open point 4), and
  `waitJob`'s bound names the job when one does.

## Rollback

`git revert $(git log --format=%H --grep='^R-246:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-125` under D-183, from N2 and §4 item 4) A process's exit raises no file
   event, so a wait for it polls; N2 keeps the author's waits on real processes ("`waitJob`, `within` and `until`
   wait on real processes by design"). The scan's kept helpers are those three and one process wait of
   `test/plant.ts` with `WAITER`'s 50 ms poll and a bound, which cleanup and `test/runtime/wrapper.test.ts`'s `ended`
   use; a `spawnSync` `timeout` (`waitJob`, `runCoordinator`, `sleptOnce`, `test/fake-engine.mjs:1049`) bounds a
   synchronous child that `within` cannot bound and makes no test wait for time, so it is class (D) allowed (the
   notes of R-242 and R-243). Children that stand in for live processes (G) and FIFOs with no writer (F) are no
   waiting (§4 item 4).
2. (2026-12-16, settled by `limen-rebuild-125` under D-183; open point 5) The deterministic proof of the lock race is
   a test of the waiter's check, called in-process: a job folder whose record is terminal, with no live pid and no
   pending run, is not settled while its `.lock` stands and is settled once it is gone. It fails at `92767a73`, whose
   waiter never reads the lock, and needs no seam in the criteria runner and no wait.
3. (2026-12-16, settled by `limen-rebuild-125` under D-183; open point 4) No test holds a job folder's lock while it
   calls `waitJob` (the facts above), so `waitJob` takes the lock wait with no exception.
4. (2026-12-17, settled by the night run of D-274 under D-183 and D-186 by D-133's method, `plan.md` D-276) The main
   session's `fails-before.mjs` run failed one test this ticket does not change, in code it does not change: "the
   status line names three of five running jobs and counts the other two" (`test/hook/wake.test.ts`), in its cleanup,
   `ENOTEMPTY` on `.limen/refusals`. Not rerun for a green result: `node --test test/hook/wake.test.ts` 10 times alone
   on this ticket's tree → 10 of 10 exit 0, 72 of 72 each (about 70 s per run). The failure is finding A-118, fixed by
   R-252; this ticket's gate passed on the same code (4500 of 4500), so it goes on to its review. The tool's exit 0
   came from that failure alone, since it copies every changed file of `test/`; the proof that this ticket's tests
   fail before it is the implementer's in-tree run (AC-8).
