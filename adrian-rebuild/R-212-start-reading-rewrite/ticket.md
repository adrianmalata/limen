<!-- PL: Ticket R-212 (etap 8, z D-256 i znaleziska A-112): test, który nadpisuje plik odczytu obciążenia startu
(`LIMEN_START_READING`) przez `writeFileSync`, na chwilę zostawia go pustym, a `readLoad` łapie tylko błąd odczytu,
nie `JSON.parse`, więc job czekający w kolejce kończy się `internal`. Zmiana: odczyt, którego treści nie da się
sparsować, znaczy to samo co brak pliku (odczyt nieznany), a testy zapisują odczyt atomowo. Test `readLoad` z pustym
plikiem pada przed zmianą. Stan: napisany 10.12. -->

# R-212 A queued job survives a start reading that its test rewrites

## Problem

- A-112 (`audit.md`, Decision): "fix — R-212 (D-256)". Its Direction: "a reproduction that has the queue poll read the
  reading file while it is empty and fails before the change, then the fix at the cause it shows: the test knob's
  reading treats a body it cannot parse as it treats a file it cannot read, and the tests write the reading
  atomically (R-212, D-256)."
- D-256 (plan, settled under D-183 and D-186): R-203's gate failed "a queued job's timeout counts from its engine's
  start, so a job that waited longer than it in the queue runs for the whole timeout" (`test/runtime/wrapper.test.ts`)
  with the job failed, kind `internal`, before its queue started it; 10 runs of the file alone passed 10 of 10. "(3) a
  new ticket R-212 (stage 8, S, `delegated`, `night`, no dependency, `planned`): a reproduction that has the queue poll
  read the emptied file and fails before the change, then the fix at the cause it shows".
- D-029 and z. 17: a test that failed once without a change of the code it runs is a finding, never rerun for a green
  gate.
- Facts at `d2860c87`:
  1. `src/runtime/queue-reading.ts:152-160`, `readLoad`: with the test knob `LIMEN_START_READING` set
     (`src/config.ts:105`, kind `test`), `await readFile(fixed, "utf8").then((body) => JSON.parse(body), () => ({}))`:
     the second handler catches only the read's failure, so a body that is not JSON (an empty file among them) rejects
     with `SyntaxError`. A missing file reads as `{}`, both values undefined, which `gateOpen` (`:197-199`) takes as
     100, an open gate; `test/plant.ts:921` says so ("Without start-reading.json the reading is unknown and the gate is
     open").
  2. `readLoad`'s callers: the queue's `decide` (`src/runtime/start-queue.ts:345`), whose rejection ends the wrapper
     with an error, and a wrapper's error ends its job failed, kind `internal` (the test "an error the job's wrapper
     throws ends its job failed, kind internal"); the queue's diagnosis (`start-queue.ts:242`, with a `.catch`); and
     `limen seat queue` (`src/runtime/queue-report.ts:30`).
  3. `writeFileSync` truncates the file before it writes it, so a reader in between reads an empty body. The tests
     that rewrite the reading while a job waits in the queue: `test/runtime/wrapper.test.ts:191` and `:397`,
     `test/s3-finish-wake.test.ts:284`, `:295` and `:310` (through `startReading()`, `:265`); the other writes of the
     file (`test/runtime/wrapper.test.ts:131`, `:156`, `:187`, `:392`, `:894`, `test/s3-finish-wake.test.ts:270`,
     `:293`, `:308`, `test/cli/stop.test.ts:126`, `test/plant.test.ts:186`, `test/s2-herdr.test.ts:101`) come before
     the job is spawned.
  4. `src/atomic-write.ts:121`, `atomicWriteSync`, writes a file whole (a temporary file and a rename).
  5. `test/runtime/queue-reading.test.ts` holds the unit tests of the reading module; `withEnvironment` (as in
     `test/runtime/queue-report.test.ts:18`) sets the knob for one test.

## Change

1. **Reading** (`src/runtime/queue-reading.ts`, `readLoad`): a test reading whose body is not JSON, or is JSON but not
   an object, reads as a missing file does, both values unknown, so a poll that meets a file being rewritten waits
   for nothing and the next poll reads the new body. The comment says why (Decision 1).
2. **Tests write the reading whole**: every write of `start-reading.json` in the files of Problem, fact 3, goes through
   `atomicWriteSync` (or one helper of `test/plant.ts` that calls it), so no test leaves the file empty while a job
   polls.
3. **Reproduction** (`test/runtime/queue-reading.test.ts`): with the knob naming an empty file, `readLoad` resolves to
   both values undefined; a second case with a body that is not JSON (`{"cpuIdle":`) does the same. It fails before
   Change 1 (rejects with `SyntaxError`).

## Out of scope

- The machine's own reading (`platform.coreTimes`, `memoryFree`), which no file feeds.
- The queue's decisions, its diagnosis and `limen seat queue`'s output for a known reading.

## Acceptance

- AC-1: `node --test test/runtime/queue-reading.test.ts` → exit 0.
- AC-2: `node --test test/runtime/wrapper.test.ts test/s3-finish-wake.test.ts` → exit 0.
- AC-3: `node --test test/runtime/start-queue.test.ts test/runtime/queue-report.test.ts test/cli/stop.test.ts test/plant.test.ts test/s2-herdr.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/runtime/queue-reading.ts test/runtime/queue-reading.test.ts test/runtime/wrapper.test.ts test/s3-finish-wake.test.ts test/cli/stop.test.ts test/plant.test.ts test/s2-herdr.test.ts test/plant.ts` → exit 0.
- AC-6: `git grep -n "writeFileSync(reading\|writeFileSync(startReading()" -- test/runtime/wrapper.test.ts test/s3-finish-wake.test.ts` → exit 1 (exit 0 at `d2860c87`).

## Migration

None: the reading file is a test knob (kind `test`); no format on disk changes.

## Risk

- A test reading written by hand with a typo now opens the gate, as a missing file does, instead of failing the job
  `internal`; the job log's queued line shows the reading as unknown, and a test that meant to hold the gate fails on
  its own assertions.

## Rollback

`git revert $(git log --format=%H --grep='^R-212:' adrian-rebuild)`; no migration to reverse.

## Decisions

Settled by `limen-rebuild-105` under D-183 and D-186, each Adrian's to overturn (2026-12-10):
1. A body that cannot be parsed reads as unknown (the gate open), as a missing file does, rather than holding the gate
   for that poll: the knob's one existing rule for no usable reading is "unknown and open" (`test/plant.ts:921`), a
   file being rewritten is a transient its next poll replaces, and holding the gate would need a third state in
   `Reading` for a test-only path (KISS). Change 2 removes the transient from the tests; Change 1 keeps a job from
   failing on one that a manual check or a later test makes.
