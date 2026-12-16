<!-- PL: Wynik R-235 (noc D-273, 16.12, bramka zielona, recenzja PASS w rundzie 1): `src/side.ts` ma funkcję `bestEffort(sink, channel, work)`
z T-01 i `SideFailureSink`, a `runInternalJob` dzieli się na nazwane kroki bez żadnego `biome-ignore`, ze wspólnym
stanem `WrapperRun`. Każdy zapis boczny wrappera (linie logu, stderr, zdarzenia silnika, próbki zakresu z próbką końca
z N4, sterowanie terminem, plik `result`) idzie przez `bestEffort` do zlewu, który trzyma porażki dla `finalizeJob` i
dopisuje linię do logu; `finalizeJob` zbiera swoje porażki tym samym kształtem. Odmowa STEER_INBOX_FULL w apply
`limen steer` kończy się `STATE_CHANGED` (Decyzja 1); testy nowych mechanizmów padały przy `f6f5ca8b`. -->

# R-235 outcome

## What was done

1. **`bestEffort`** (Change 1). `src/side.ts` holds `SideError` (`{ channel, error }`), `SideFailureSink` (`add`),
   `bestEffort(sink, channel, work): Promise<T | undefined>` (one `try`/`catch`, no named function inside, so the
   handler scan's exclusion of `bestEffort` covers it with no change of the scan), `sideFailure` (the record's entry of a
   `SideError`, with the time it was added; it was finalize's local `sideFailure`) and `listSink(list)`, a sink that
   adds each failure to a list. The helper writes nothing.
2. **The wrapper's side channels** (Change 2). `failLog` is gone. The wrapper's sink (`wrapperRun`,
   `src/runtime/wrapper.ts:233`) keeps each failure in `WrapperRun.sideFailures` and queues one line
   `side failure: <channel>: <message>` on the log's chain; that line's own failure is kept with no line of its own, so
   a log that takes no line ends the chain. Every `finalizeJob` the wrapper calls after the state exists passes
   `sideFailures: run.sideFailures`, which the terminal transition writes before the end's own (new
   `FinalizeOptions.sideFailures`, read inside the transition). Channels: `log` (Limen's lines through `appendLine` and
   `queueLine`: the TERM and KILL lines, the exhaustion's TERM line, `worker started`, `assistant <stop>`, the engine's
   end line; and the engine's stderr), `engine events` (`applyEvents`: `recordEvents` and the question read),
   `scope samples` (each tick and the end's sample, inside `scopeSamples`), `deadline steer`, `result` (the result file
   at the engine's exit 0). A job whose engine exits 0 while the end's sample read and the log append both fail ends
   `done` (N4).
3. **`finalizeJob`'s collection** (Change 3). `commit count`, `log` and `criteria run` go through `bestEffort` into a
   `listSink` of the end's list; `readScope` reads through `bestEffort` into its own list (its shape `ScopeRead` stays,
   for the reaper). `dueRun` (`src/job/criteria-runs.ts`) takes a `SideFailureSink` instead of an array, and
   `parentRuns` reads the parent's record through `bestEffort` with a sink that names the parent, so the message is
   the one of `f6f5ca8b`.
4. **The split** (Change 4). `runInternalJob` (`:127`, 33 lines) reads the environment and calls the steps in the order
   of `f6f5ca8b`: `scopeChecked` (`:168`, the group's deadline and the scope check), `wrapperRun` and `forwardTerm`
   (`:275`, the TERM handler), the record and its profile, `startedRunning` (`:316`, the transition to running and the
   start queue, with `endBeforeEngine` `:305`), the setup and `launchable`, then `runEngine` (`:388`): `engineTimeout`,
   the samples, `engineArgv`, the parser, the setup's stop check, `startEngine` (`:491`, spawn and the stdout, stderr and
   exit handlers), the `worker started` line, `armLimits` (`:564`, ticks, the time limit, the deadline steer), the
   outcome, the flush, and `endOfEngine` (`:647`, the stop reason, the own end, the gate, the last sample, the end).
   `endEngine`, `exhaust`, `terminated` and `countedTool` are the old closures. The state the handlers share is one
   `WrapperRun` and, once the engine can start, one `EngineRun` (`seen`, `samples`, `settled`, `ended`), read by field
   at each use (the ticket's Risk). No function carries a `biome-ignore`.
5. **Tests** (Change 5): `test/side.test.ts` (3 tests); in `test/runtime/wrapper.test.ts` the N4 test and the deadline
   steer's test; in `test/job/steer-delivery.test.ts` the steer whose last number a notice takes after the re-read.
6. **The ratchets** (Change 6), `test/structure.test.ts`: `THROWLESS_HANDLERS` `src/runtime/wrapper.ts` 10 → 1 (the
   `runningLimit` catch stays), `src/job/finalize.ts` 10 → 6 (`readScope`'s `.then`, the commit count's, the log's and
   `dueEnd`'s handlers go), `src/job/criteria-runs.ts` 5 → 4 (`parentRuns`); `DEBT_SUPPRESSIONS` loses both entries of
   `src/runtime/wrapper.ts`; the write exception of the engine's stderr moves from `runInternalJob` to `startEngine`
   (same file, same one `appendFile`). `CASTS`, `UNTYPED_THROWS` and the other counts do not change; none rises.
7. **The steer's last number** (Change 7, Decision 1). `steerOperation`'s apply calls `steered` (`src/job/steer-delivery.ts`),
   which ends a `STEER_INBOX_FULL` of `enqueueSteer` in `stateChanged(...)` (class `transient`, `next` null, so the
   runner's `withAgain` names the same steer); any other error is rethrown as it is. The notices take no lock. The
   comments of `steerOperation` and `enqueueSteer` say so.

## Proof

From the repository root, by D-161 (a) without the full gate; plain `node --test`, no private TMPDIR.

| Command | Exit | Counts |
|---|---|---|
| AC-1: `node --test --test-concurrency=4 --test-timeout=180000 test/runtime/wrapper.test.ts test/job/finalize.test.ts test/side.test.ts test/job/steer-delivery.test.ts test/cli/steer.test.ts` | 0 | 90 / 90 pass |
| AC-2: `node --test --test-concurrency=4 --test-timeout=180000 test/structure.test.ts test/registry.test.ts` | 0 | 139 / 139 pass |
| AC-3: `git grep -n -e 'biome-ignore' -e 'failLog' -- src/runtime/wrapper.ts` | 1 (no match) | no line |
| AC-4: `npx tsc --noEmit` | 0 | |
| AC-5: `npx biome check --error-on-warnings src test` | 0 | 430 files |
| `node --test --test-concurrency=4 --test-timeout=180000 test/job/criteria-runs.test.ts test/runtime/reap.test.ts test/cli/show.test.ts test/job/steer-inbox.test.ts test/research/engine-run.test.ts` (the other readers of `dueRun`, `readScope`, the inbox and the research notice) | 0 | 94 / 94 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |

AC-3's run printed nothing; the tool shell does not show `git grep`'s exit 1 for no match.

The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-235.gate` → exit 0;
`npm run check` 4355 / 4355 pass, the tools' tests 872 / 872 pass.

## Fails before

The main session's run: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-235.fails` →
exit 0: "test/job/steer-delivery.test.ts, test/runtime/wrapper.test.ts, test/structure.test.ts, test/side.test.ts fail
at HEAD (exit 1)". The failing tests at `f6f5ca8b`:

- `test/job/steer-delivery.test.ts`: "STATE_CHANGED: a steer whose job's last entry number a notice took after the
  re-read under the job's lock exits 3, names the same steer and leaves the snapshot identical".
- `test/runtime/wrapper.test.ts`: "a job whose engine exits 0 while the end's sample read and the log append both fail
  ends done, with its side failures in record.json and limen show"; "a deadline steer whose write fails is a side
  failure that the job's record holds with its end".
- `test/side.test.ts`: the file (`ERR_MODULE_NOT_FOUND` for `src/side.ts`).
- `test/structure.test.ts` (the ratchets that fall): "T-01: the handlers in src/, hook/, bin/ and seat/ that can end
  without a throw are, file by file, the baseline's"; "T-25: outside src/atomic-write.ts no file of src/, hook/ or seat/
  imports or calls a write primitive or opens a file for writing, except the listed sites"; "T-25: every primitive of
  the write exception list keeps a call in its file and function"; "T-29: every test file sits at its subject, but the
  files that test the repository"; "T-27: the biome-ignore comments in src/, hook/, bin/, seat/ and test/ whose reason
  holds a debt word are the listed ones".

The implementer's runs at `f6f5ca8b`'s code, with the new tests written and before any change of `src/`:

- `node --test test/side.test.ts` → exit 1: `Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/side.ts'
  imported from …/test/side.test.ts` (the file's 3 tests).
- `node --test --test-name-pattern="after the re-read" test/job/steer-delivery.test.ts` → exit 1:
  `+ class: 'internal', code: 'REFUSED_AFTER_VALIDATE', next: null` against `- class: 'transient', code:
  'STATE_CHANGED', next: "limen steer 2026-12-02-steer-1a2b3c4d 'fix the test first'"` (`LimenError: STEER_INBOX_FULL
  after the command's checks: no steer can reach … every entry number up to 9999 is taken …`). The test's snapshot
  assertion changed after this run (both snapshots are now taken inside the lock); the failure at `f6f5ca8b` is the
  `assert.rejects` before it, so it stands.
- `node --test --test-name-pattern="end's sample read and the log append both fail|deadline steer whose write fails"
  test/runtime/wrapper.test.ts` → exit 1, 0 / 2 pass: N4's test `'failed' !== 'done'` (the wrapper rejected and
  `src/main.ts` ended the job `failed`, kind `internal`); the steer's test `[ 'timeout', [] ]` against `[ 'timeout', [
  [ 'deadline steer', true ] ] ]` (the failure went only to a `log write failed` line).

## Deviations from the ticket

1. **`src/job/criteria-runs.ts` changes** (Change 3 names the `criteria run` channel, not the file): `dueRun` takes the
   sink, and `parentRuns`' swallowing `.catch` becomes `bestEffort` with a sink that names the parent, so its
   `THROWLESS_HANDLERS` count falls 5 → 4. Its message and its test ("a worker's done end on a ticket whose parent's
   record cannot be read …") are unchanged.
2. **More writes than the ticket lists go through `bestEffort`**, as "each side write of the wrapper": the `result`
   file at the engine's exit 0 (a `.catch(() => {})` before, so its failure was silent), the `worker started` line (a
   failed append there rejected the wrapper and ended a running job `failed`, kind `internal`) and the `assistant
   <stop>` line (`.catch(() => {})` before).
3. **One wait more:** the engine-exit path awaits the log's chain once more before its `finalizeJob`, as the
   signalled path already did, so the sink's lines of a failure at the end (and that line's own failure) land before the
   terminal line and in the record. Without it the N4 record would hold one `log` entry or two by timing. The same
   wait puts a TERM line queued after the engine's exit before the terminal line, where it raced `finalizeJob` before
   (review round 1, note 3): only the log's order changes, not the job's end.
4. **The log's words change:** `log write failed: <message>` becomes `side failure: <channel>: <message>`, queued at the
   end of the log's chain rather than at the failed step's place. Two assertions of `test/runtime/wrapper.test.ts` (the
   limits file and NO_PUBLISHED_COPY tests) read `side failure` instead of `log write failed`, so they still check that
   no failure line hides the cause.
5. **Every `finalizeJob` of the wrapper after its state exists passes its side failures** (the launch failure, the
   ends before the engine, the queue's failure, the own end, the engine's end), so a TERM line that failed before the
   engine started is in the record too.
6. **`test/job/steer-delivery.test.ts` imports `steerOperation` statically;** the two dynamic imports with the comment
   "so that the file's other tests run on a tree that has no such export" went, since `steerOperation` exists at
   `f6f5ca8b`.
7. **The file grows** from 833 to 1080 lines: the two state types with their field comments, the steps' signatures and
   doc comments, and the formatter's wraps.

## Unmeasured

None: every changed path runs on the fake engine and the tests' systemd.

## Open points

1. The inventory's row for R-235 names `src/runtime/wrapper.ts:830` (`requiredEnvironment`'s `throw new Error(`); the
   ticket's Change does not, so it stays and `UNTYPED_THROWS` keeps 36.
2. N4's record holds `scope samples` (the end sample's log line failed), then `log` twice (the sink's line of it, and
   the terminal line in `finalizeJob`), each `EISDIR`. The text of the failed read itself (`scope CPU unavailable: …`)
   is lost with the log line that carried it; the side failure names the append that failed. A sink line's own failure
   is a second `log` entry by design (no failure vanishes).
3. `src/job/finalize.ts` keeps 6 handlers: the four of `afterEnd` (their failures go to the log, as the file's header
   says) and two `readdir(…).catch(() => [])`; Change 3 names none of them.
4. The research run's deadline notice (`src/research/engine-run.ts`) is unchanged; its race with `limen steer` ends in
   `STATE_CHANGED` through the same `steered` (Change 7).
