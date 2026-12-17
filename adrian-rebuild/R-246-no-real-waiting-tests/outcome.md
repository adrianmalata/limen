<!-- PL: Wynik R-246 (17.12, noc D-274, szkic implementera): `waitJob` czeka też na zwolnienie blokady folderu joba
przez funkcję `jobWait`, którą test wywołuje w procesie, więc `lockReleased` i jego wywołania zniknęły. Nowy skan T-31
(4) w `test/structure.test.ts` czyta kod i napisy-kod całego `test/` i trzyma zero realnego czekania poza czterema
pomocnikami `test/plant.ts` (`WAITER`, `until`, `within`, `exitedWithin`); każde z czternastu miejsc z HEAD odeszło
przez sygnał testu, `within`/`until`, wspólny poll procesów albo FIFO otwarte `r+`. Duplikaty (`fresh`, `HELD`/`OPEN`,
`ended`, `occurrences`, `TAB_HERDR`, Herdr dzwonka) mają po jednej definicji, a każdy zmieniony plik testu otwiera
jedna linia. Stan: zamknięty po rundzie 1 recenzji (PASS); bramka sesji głównej zielona; jednorazowy błąd
sprzątania testu wake w przebiegu `fails-before` to A-118 (R-252, D-276); uwagi recenzji w punktach otwartych 8–11
i w notatce R-082. -->

# R-246 outcome

## What was done

1. **`waitJob` waits for the lock (Change 1, N6, Decisions 2 and 3).** `test/plant.ts:118` `jobWait(dir, terminal,
   lock)` is the waiter's check as a function: a starting or running record waits for a file event; a terminal one
   whose process lives, or whose criteria run or filing is `pending`, asks for the 50 ms poll; then the folder's lock,
   `lockPath({ folder: dir })` passed by `waitJob` as the child's third argument, must be gone (`existsSync`) before
   it is `{ settled: state }`; any other state throws. `WAITER` (`:143`) holds the source of `processExited` (`:91`)
   and `jobWait` through `Function.prototype.toString` and the 50 ms of `PROCESS_POLL_MS` (`:85`), so the child and the
   in-process test run one definition. `waitJob`'s bound error names the job and what it waits for. `lockReleased` and
   every use of it (44 lines in ten test files at HEAD, imports included) are gone; the helpers that only passed a
   signal to it lost the
   parameter (`settledRefusal` and `ranLandJob` of `cli/group`, `done` and `conflictingJob` of `cli/land`,
   `candidateWorker`, `askedJob` and `ticketWorker` of `cli/spawn`, `spawnedJob` and `spawnedTask` of
   `job/spawning`), `settled` of `old-names` became `waitJob`, and three `cli/spawn` tests became synchronous.
2. **The scan of T-31 (4) (Change 2, N2, N4)**: `test/structure.test.ts:3650-4000`, defined below, with its fixture
   test (`:3930`) and the repository test (`:3983`).
3. **Each counted site went (Change 3)**: the table below.
4. **FIFO gates (Change 4).** `release()` (`plant.ts:1997`) opens `fake-gate` with `r+` and closes it after its line:
   the fake engine opens its end before it writes `fake-blocked-<n>`, so the line waits in the FIFO for it.
   `heldCoordinator` (`cli/group.test.ts:1684`) waits for the session's exit through `once(…, { signal: ends })`, after
   the gate opened, only while the session has not exited.
5. **One definition per name (Change 5)**: the folds below; `HERDR_FAKE`'s comment says what it does with concurrent
   calls (it does not serialize them; of two changing calls at once only the later rename's change stays).
6. **Openings (Change 6).** Every test file this change writes opens with one line; thirteen of them had 3–10 lines
   (`fake-engine.test`, `cli/ask`, `cli/replay`, `cli/stop`, `job/criteria-runs`, `job/filing`, `job/finalize`,
   `job/landing`, `job/spawning`, `research/engine-run`, `runtime/retiring`, `runtime/start-queue`,
   `runtime/wrapper`); the other thirteen test files it writes already had one. `test/plant.ts` and
   `test/fake-engine.mjs` are helpers; their openings stay, `plant.ts`'s with its last sentence brought up to date.

### The scan

Its definition follows the inventory's §1.3 and §4 item 4 (`realWaits`, `:3903`). It reads every `.ts`, `.mts`,
`.cts`, `.js`, `.mjs`, `.cjs` file git knows below `test/` (a shell fixture there is data no test runs), through
TypeScript's parser, and reads as code every string and template of it that calls something and names a form (a
child's `-e` text, `WAITER`, a fake's script); a substitution reads as `_`. A site belongs to its top-level statement.

Counted, with the class of §1.3:

| Form | Class |
| --- | --- |
| a string that names `timers/promises` or `node:timers/promises`, so any import of the module | §4 item 4's import |
| a call of `setTimeout` or `setInterval` whose callback does something and whose delay is not absent or `0` | (A) sleep, (B) poll, (D) bound outside `within` |
| `Atomics.wait` with a fourth argument, a timeout | (A) |
| `execFileSync`, `execSync` or `spawnSync` of `sleep …` | (A) |
| a `while` or `do` loop that awaits nothing and whose body is empty or only assigns a call's result to names its condition reads | (C) spin |
| an open of a FIFO the tests make (`mkfifo`) that can wait for the other end: `writeFile*`, `appendFile*`, `readFile*`, `create*Stream`, `open*` without `r+`, `O_RDWR` or `O_NONBLOCK` | (E) not under `until`/`within`/a signal |

A FIFO counts when the top-level statement of the open makes it, or a helper file of `test/` does (the fake engine's
`fake-gate`). Not counted, each in the fixture test: a timer whose callback is empty (an idle stand-in's keep-alive,
(G)); a delay of `0` and `setImmediate` (H); a three-argument `Atomics.wait` and `spawn("sleep", …)` (G); a bounded
synchronous child (`spawnSync`'s `timeout`, (D) by Decision 1); a FIFO with no writer (F); an `r+` open (E); a loop
that awaits (H); a loop that computes its next value itself; mocked timers (H); `until` and `within`.

The listed exceptions, `KEPT_WAITS` (`:3662`), each with its reason in the code, and the repository test fails on an
exception that no longer holds a counted form:

| Holder in `test/plant.ts` | Reason |
| --- | --- |
| `WAITER` | `waitJob`'s child watches a job folder and reads the job's process every 50 ms, since an exit raises no file event |
| `until` | the wait on file events, bounded by the test's signal; its one-second re-check covers a watch that starts late |
| `within` | the one bound of a wait on file events, with the same re-check |
| `exitedWithin` | the one poll of processes, every 50 ms and bounded (Decision 1): cleanup and a wrapper's end |

### Each counted site at HEAD and what replaced it

The repository test's own run on the working tree before the other files changed (below) named the ten sites outside
`test/plant.ts`; the four of `test/plant.ts` at HEAD are read from `git show HEAD:test/plant.ts`.

| Site at HEAD (`de1a5365`) | Replaced by |
| --- | --- |
| `test/plant.ts:42` `timers/promises` (cleanup's `delay(STOP_CHECK_MS)`, `:1276`) | `stopProcesses` (`:1281`) rounds through `exitedWithin` (`:1980`), 50 ms, bound `STOP_MS` |
| `test/plant.ts:515` `setTimeout` bound of `scopeProcess`'s `end` | `once(child, "exit", { signal: t.signal })`, "still running" when the test ends first |
| `test/plant.ts:1970` `release()`'s write-only open of `fake-gate` | an `r+` open (`:1997`) |
| `test/plant.ts:2319` the fetch sink's `setTimeout(…, delayMs ?? 0)` | gone with `delayMs`, which no test set |
| `test/cli/stop.test.ts:87` a 3 s `setTimeout` bound | `once(wrapper, "exit", { signal: t.signal })` |
| `test/fake-engine.mjs:731` 20 ms after each cut piece | the pieces written back to back, each flushed (Open point 2) |
| `test/fake-engine.test.ts:644` write-only open of `hold-gate` | an `r+` open kept until the late job's wakes are recorded |
| `test/job/finalize.test.ts:242` `open(peak, "w")`, the rendezvous with the finisher | `fifoWriter`: an `O_WRONLY | O_NONBLOCK` open tried again under `until` until a reader holds the FIFO (ENXIO before) |
| `test/research/engine-run.test.ts:120` write-only open of `fake-gate` | `release(jobDir, t.signal)` |
| `test/runtime/start-queue.test.ts:11` `timers/promises` (`ended`'s 5 s race `:42`, `:381`) | `ended(waiting, signal)`, a race with `once(t.signal, "abort")` |
| `test/runtime/wrapper.test.ts:18` `timers/promises` (`ended`'s 20 ms loop `:114-121`) | `wrapperEnded` through `exitedWithin` |
| `test/runtime/wrapper.test.ts:566` `writeFileSync` of `prepare-gate`, a synchronous write-only open | an `r+` open kept until the job ended; the `--prepare` reads one line (`read -r`), not to an end of file |
| `test/runtime/wrapper.test.ts:826` a 50 ms `setInterval` raising the busy scope's CPU time | `BUILD`, a child that answers each of the wrapper's reads of the scope's `cpu.stat` FIFO with 100 ms more and puts a new FIFO at the path for the next read |
| `test/structure.test.ts:1957`, `:2260`, `:2273-2276`, `:2290` (the module's name and a `setTimeout` in the read walk's own fixtures; read from HEAD's text, not run) | spelled through `TIMERS_MODULE` and `WAIT_WORDS`, so the scan, which reads strings as code, and AC-5 find them nowhere |

`heldCoordinator`'s unbounded `await exited` (R-244's note) is no form of §4 item 4; Change 4 bounded it by name.

### The folds (Change 5)

| Name | Old places | New place |
| --- | --- | --- |
| `fresh(t)` | `cli/ask`, `cli/land`, `cli/replay`, `cli/seat-sweep`, `job/criteria-runs`, `job/filing`, `runtime/pruning`, `runtime/retiring` (eight identical copies) | `plant.ts:1177` |
| `HELD`, `OPEN` | `cli/spawn:1152-1153`, `hook/wake:1991-1992` (objects); `runtime/start-queue:45-47` (JSON strings, `OPEN` at 80 % idle); inline `HELD` in `cli/stop:127` and `plant.test:205` | `plant.ts:1833-1835`; start-queue writes `readingText(reading)` |
| `ended(p, id, signal)` | `cli/continue:69`; the same wait inline in `cli/stop` (2) and `runtime/wrapper` (1) | `jobEnded` of `plant.ts` |
| `occurrences` | `plant.ts` (a marker's count) and `structure.test.ts:179` (a literal's count in folders) | `plant.ts` keeps it; the scan's is `literalCount` |
| `TAB_HERDR` | `cli/spawn:2276` | `herdrFake(join(p.parent, "herdr"), { tabs: {} })`, read through `calls()` |
| the doorbell's fake Herdr | `cli/github:2095` | `herdrFake(p.bin, { tabs: {} })` at the old fake's path; the prompts' panes from `calls()` |
| `exited(pid)` | `plant.test:39` and `WAITER`'s copy | `processExited` (`plant.ts:91`) |
| readers of a fake's appended lines | `requests()`, `engineLines` (so `engineEvents`, `engineViews`), `hook/wake`'s `runSteps`, `entriesHolding` and `sleptOnce`, `cli/continue`'s `contextEntries`, `cli/spawn`'s Herdr reader | `engineLines` reads through `endedLines`; the Herdr reader is `herdrFake`'s `calls()` |

## Proof

Run from the repository root on the working tree, with plain `node --test` (no gate environment; no test failed or
skipped for the temporary folder's mode). Per D-161 (a) the main session runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: `node --test test/structure.test.ts test/plant.test.ts` | 0 | 125 tests, 125 pass, 24.0 s |
| AC-2: `node --test test/runtime/wrapper.test.ts test/runtime/start-queue.test.ts test/cli/stop.test.ts test/fake-engine.test.ts` | 0 | 108 tests, 108 pass, 105.8 s |
| AC-3: `node --test test/cli/abandon.test.ts test/cli/continue.test.ts test/cli/group.test.ts test/cli/land.test.ts test/cli/spawn.test.ts` | 0 | 452 tests, 452 pass, 597.3 s |
| AC-4: `node --test test/job/landing.test.ts test/job/spawning.test.ts test/old-names.test.ts test/registry.test.ts test/hook/wake.test.ts test/cli/github.test.ts` | 0 | 283 tests, 283 pass, 174.9 s |
| AC-5: `git grep -n -e 'lockReleased' -e 'timers/promises' -e 'TAB_HERDR' -e 'delayMs' -- test` | 1 (git grep's status for no match) | no line |
| AC-6: `npx tsc --noEmit` | 0 | no output |
| AC-7: `npx biome check --error-on-warnings test` | 0 | 216 files, no fixes |
| the other changed files: `node --test test/cli/ask.test.ts test/cli/replay.test.ts test/cli/seat-sweep.test.ts test/job/criteria-runs.test.ts test/job/filing.test.ts test/runtime/pruning.test.ts test/runtime/retiring.test.ts test/job/finalize.test.ts test/research/engine-run.test.ts` | 0 | 225 tests, 225 pass |
| the other callers of `waitJob`, `release` and the changed helpers, in three runs (`cli/board`, `diff`, `open`, `research`, `show`, `stats`, `status`, `steer`, `ticket`; `hook/communication`, `steering`, `entry`, `fixed-text`, `group-peer`; `job/creation`, `repo`, `continuation`, `reference`; `lock`; `project/main-guard`; `runtime/reap`, `job-setup`, `launcher`; `integrations/herdr`; `platform/linux`) | 0 each | 456, 135 and 79 tests, all pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

`cli/continue`'s `contextEntries` moved onto `engineLines` after the AC-3 run; its three tests ran again alone (3 pass).

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-246.gate` → exit 0:
tests 4500, pass 4500; tools 872, pass 872.

### The tests that failed before the change

The scan, on the working tree with `test/plant.ts` already changed and every other file as at HEAD:

```
node --test --test-name-pattern="real waiting|T-31" test/structure.test.ts
exit 1 · tests 2 · pass 1 · fail 1
✔ the scan of real waiting counts a sleep, a poll, a bound, a spin, … and skips the allowed forms
✖ T-31: no file of test/ waits in real time but the kept helpers of test/plant.ts, and each of them still does
  +   waits: [
  +     'test/cli/stop.test.ts:87: calls setTimeout (test "a stop that read a starting job, whose wrapper then won …")',
  +     'test/fake-engine.mjs:731: calls setTimeout (printReply)',
  +     `test/fake-engine.test.ts:644: opens the FIFO hold-gate in writeFile and waits (test "a wake sent while …")`,
  +     `test/job/finalize.test.ts:242: opens the FIFO memory.peak in open and waits (test "T-05: a done end of …")`,
  +     'test/research/engine-run.test.ts:120: opens the FIFO fake-gate in writeFile and waits (withBrokenRecord)',
  +     'test/runtime/start-queue.test.ts:11: names node:timers/promises (line 11)',
  +     'test/runtime/wrapper.test.ts:18: names node:timers/promises (line 18)',
  +     `test/runtime/wrapper.test.ts:566: opens the FIFO prepare-gate in writeFileSync and waits (test "a hook's refusal …")`,
  +     `test/runtime/wrapper.test.ts:826: calls setInterval (test "a job whose scope's CPU time grows while its tool waits, …")`,
  +     'test/structure.test.ts:318: spins on its condition (unwrapped)'
  +   ]
```

The last line was the scan's own false hit, an unwrapping loop (`inner = inner.expression`); the spin rule now asks
for a call's result in the body (Deviation 4). With `test/plant.ts` as at HEAD the same test also names its four
sites above and reports `exitedWithin` as an exception that holds nothing, since HEAD has no such helper.

Decision 2's test, against a check with HEAD's rule (the last line of `jobWait` made to settle whatever the lock,
`lock === "" ? { poll: false } : { settled: state }`, then restored):

```
node --test --test-name-pattern="check of waitJob" test/plant.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ the check of waitJob leaves a terminal job whose process and runs ended unsettled while its folder's lock stands,
  and settles it once the lock is gone
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    [
      {
  +     settled: 'done'
  -     poll: false
      },
      {
        settled: 'done'
      }
    ]
```

At HEAD itself `test/plant.ts` exports no `jobWait`, so the new `test/plant.test.ts` copied over HEAD fails at its
import ("does not provide an export named 'jobWait'"): HEAD's waiter has no check a test can call, and its `WAITER`
(`git show HEAD:test/plant.ts`, `:97-146`) never reads the lock.

### Time

AC-3 took 597.3 s after the change (above); its time before was not measured, since this run cannot put HEAD's tree
in place (no checkout or stash; `fails-before.mjs` is the main session's). The process waits stay on the 50 ms poll
(Decision 1). What moves the time: cleanup's re-listing after SIGKILL waits 50 ms where it waited 20 ms; each reply of
the fake engine loses its three 20 ms pauses; the T-05 finalize test now waits up to one second for `until`'s re-check
(Open point 3).

## Deviations from the ticket

1. **Sites beyond the ticket's list.** The FIFO rule found four write-only FIFO opens the ticket's facts do not list
   (`fake-engine.test.ts:644`, `finalize.test.ts:242`, `engine-run.test.ts:120`, `wrapper.test.ts:566`); Change 3
   ("each counted site goes") took them, each in R-242's form or under `until`.
2. **AC-5 and the scan's own text.** At HEAD `test/structure.test.ts` names `timers/promises` in the T-04 read walk's
   set and fixtures (14 lines), so AC-5 could not exit 1 while they stood. The module's name is joined from its parts
   once (`TIMERS_MODULE`, `:1958`), and the read walk's fixtures and expected lines take it through a template; two of
   their test names say "Node's promise timers" instead of the module's path. No assertion changed.
3. **The scan's fixtures spell each form through `WAIT_WORDS`**, since the scan reads the strings of
   `test/structure.test.ts` as code as it reads any child's code; the alternative, listing that file as an exception,
   would break "the kept helpers are the only listed exceptions".
4. **The spin rule** counts a loop whose body only assigns a *call's* result to names its condition reads (s8's
   `seen = doneEvents()` form), not one that computes its next value itself; the first form of the rule hit
   `unwrapped` (`structure.test.ts:318`). The fixture test shows both.
5. **`HELD`/`OPEN` of `runtime/start-queue`** were JSON strings, and its `OPEN` was 80 % idle; they are the plant's
   objects now (90 %), written as `${JSON.stringify(reading)}\n`. Both values are above the gate's 25 %; no assertion
   reads them.
6. **`job/spawning.test.ts`'s opening**, which R-248 names, is one line now: Change 6 and D-270 (2) (a) bind every
   file this change writes, and the file lost its `lockReleased` call.
7. **The doorbell's fake Herdr** lives in the plant's `bin`, where the old one stood (`herdrFake(p.bin, …)`), so
   `herdr` on the plant's PATH is the same program as `LIMEN_HERDR`; `herdrFake`'s doc says "a new folder", and
   `mkdir` with `recursive` takes an existing one. Its tab ids are now `t<N>` (were `w1:t<N>`) and its `tab get`
   carries the label (was `focused: true`); no assertion reads either.
8. **The background build's assertion.** `stopped === undefined` (no failed write in the test's interval) is now
   `build.exitCode === null` (the build child never ended). It is not the same fact (corrected by the main session,
   review round 1 note 1): `BUILD` waits almost all its time in its open of the FIFO for the wrapper's next read, and
   a removed FIFO does not wake that open, so the element can hardly fail where the old one failed within 50 ms once
   the scope's folder went. The test's own fact, that the busy job keeps running, stays asserted by `busyState`
   (Open point 8).

## Open points

1. **For R-082's notes, waits only a change in `src/` could remove**: the tests that wait out Limen's own wall-clock
   limits, shortened by test knobs (a stall window `toolStall: "1s"` and `LIMEN_STALL_TICK_MS` 50, a worker's
   `timeout: "1s"`, a `--prepare` limit of 1 s, `LIMEN_STOP_GRACE_MS` 200, `LIMEN_CRITERIA_MINUTE_MS` 1000,
   `LIMEN_START_POLL_MS` 50/20): only an injectable clock in `src/runtime/wrapper.ts`, `src/runtime/start-queue.ts`
   and `src/job/criteria-runs.ts` could remove them (T-31 (3)'s artificial clock). The scan does not count them: the
   timer is Limen's.
2. **For R-082's notes, the cut line's proof.** With no pause, the fake engine's pieces of a line cut inside a
   multi-byte letter may reach the wrapper in one chunk, so the end-to-end run no longer exercises the wrapper's
   decoder each time (it never did deterministically: 20 ms only made a separate read likely). A deterministic test
   needs the wrapper's stdout handling (`src/runtime/wrapper.ts:503-505`, `setEncoding` and `parser.push`) as a
   function a test can feed cut chunks.
3. **The T-05 finalize test** waits through `until`'s one-second re-check, since the finisher's open of
   `memory.peak` raises no file event: about one second more per run. A seam of `finalizeJob` between its first read
   of the record and its transition (as `beforeScopeEnd` is after it) would make it an event; that is a change in
   `src/` (R-082's notes).
4. **`plant.test.ts`'s A-088 test** keeps its stand-in wrapper that lives one second by an idle timer
   (`WRAPPER_TAIL_MS`); the scan reads it as an idle stand-in (G), as the inventory did, though the test waits that
   second through `waitJob` by design. Decision 2's in-process check could prove the pid rule without it; the test is
   unchanged here.
5. **Same names left for another meaning**: `ended` in `cli/research`, `job/filing` and `runtime/stalled-tool`, and
   `HELD`/`OPEN` constants of other things in `seat/alerts`, `project/provider-usage` and `runtime/queue-report`;
   `cli/github` keeps two small shell fakes of Herdr's `agent prompt` (`:692`, `:1052`, and a failing one at
   `:1179`), which the ticket's note does not name.
6. **Not counted by the scan, by its definition**: `rm(…, { maxRetries: 10, retryDelay: 100 })` of the plant's
   cleanup (Node's own retry on a transient error) and the 1 s re-checks inside `until` and `within` (kept helpers).
7. **For `fails-before.mjs`** (corrected by the main session): the tool copies every new and changed file of `test/`,
   `test/plant.ts` included, so in its copy the T-31 test reads the changed files and passes, and `plant.test.ts`
   finds `jobWait`; it cannot show this ticket's tests failing (`## Fails before`).

The main session added these from review round 1 (D-092; no ticket of the plan rewrites these tests or the scan):

8. **The background build's element** `build.exitCode === null` can hardly fail (Deviation 8; note 1): a later change
   of that test reads the build's own failed write from the child, as `stopped` did.
9. **Holes of the scan with no site today** (notes 3–5): a spin written as a `for` loop, or a `while` body that does
   more than assign a call's result to a name its condition reads; a form a child's code spells through a template
   substitution (read as `_`), and a child script joined from one string per line, which hides a timer's delay; a FIFO
   a local helper of a `.test.ts` file makes in another top-level statement than its open. The scan's zero count shows
   none stands today; the next change of the scan widens it where a site appears.
10. **`waitJob`'s lock argument** (note 8): Decision 2's test calls `jobWait` in-process, so a `waitJob` that dropped
    `lockPath` as the child's third argument (`existsSync(undefined)` is false) would settle as HEAD's did and no test
    would fail; a test of `waitJob` itself on a folder whose lock a child removes after a delay is a wait in real time,
    which the scan forbids, so the argument is checked only by reading `waitJob`.
11. **`once(child, "exit", { signal })`** in `scopeProcess` (`test/plant.ts`) and the stop race test reads a child's own
    `error` event, a failed start among them, as "still running" (note 9): a misleading message in a failure path,
    not a wrong result.

Open point 3 also covers `until`'s doc comment, "Nothing here waits for time to pass", which `fifoWriter` contradicts
while it ends on the one-second re-check (note 6, T-30); the comment changes with the seam that removes that wait.

## Measurement

`unmeasured` (M-10): the gate's run time at the stage tag, which this change moves (Time above).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-246.fails`
→ exit 0 ("… fail at HEAD (exit 1)" for the 26 new and changed test files), at `de1a5365`'s code: tests 1193, pass
1192, fail 1. The one failure is a test this ticket does not change, in code it does not change:

```
✖ the status line names three of five running jobs and counts the other two
  [Error: ENOTEMPTY: directory not empty, rmdir '…/limen-wake-five-g3yc7Y/.limen/refusals']
```

That failure is finding A-118, fixed by R-252 (`plan.md` D-276; `ticket.md` → Decision 4): 10 runs of
`node --test test/hook/wake.test.ts` alone on this ticket's tree passed 10 of 10 (72 of 72 each), and the main
session's gate on the same code passed it (4500 of 4500). The tool copies every new and changed file of `test/` from
the working tree over HEAD's, `test/plant.ts` included, so for this change of tests only every one of its tests passes
in the copy, the T-31 scan and Decision 2's test among them: the tool's exit 0 came from A-118's failure alone and
proves nothing of this ticket. The proof that its tests fail before it is the implementer's in-tree run above ("The
tests that failed before the change"), as AC-8 says and as R-242's was.
