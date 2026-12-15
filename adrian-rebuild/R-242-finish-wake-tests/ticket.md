<!-- PL: Ticket R-242 (etap 9, trzecia z dziewięciu części R-083 według D-270): opowieść o końcu joba i wake'u z pliku
`s3-finish-wake` przechodzi do `test/hook/wake.test.ts` (testy wake'ów, każdy z własnym przebiegiem i sesją) i do
`test/cli/spawn.test.ts` (pochodzenie joba i kolejność kolejki startu). W `hook/wake.test.ts` znika prawdziwe czekanie:
lokalne `until` i `settlesWithin` przechodzą na `within` z rośliny, a zapis FIFO testu A-089 dostaje granicę (N4).
Stan: napisany 15.12 przy `0c48c403`, do pracy delegowanej. -->

# R-242 The finish and wake story moves to `hook/wake` with a run per test
Vision: V-1

## Problem

- T-29 (`taste.md`), Rule (1), (3), (5), (6), as R-241 quotes them: a test file named after its subject, one mechanism
  per test, a one-line opening, no `test/s<N>-` files. T-31 (4): "A scan: no real waiting in tests."
- D-270, quoted from `plan.md`: (1) "R-241–R-245 (M) move the `s` files (…; the finish and wake story; …)"; (2) "(a)
  T-29 (5), one opening line, binds the files the notes name and every file a part writes or moves …; (d) a test that
  runs a `limen` command goes to that command's file, a test that drives a hook through the fake engine to the hook's
  file, and a test that calls a module in-process to the module's mirror (T-29 (1))"; (3) "Its technical choices §4
  1–8 stand as recommended".
- `evidence/inventories/R-083.md`: §7, row R-242: "The finish and wake story moves to `hook/wake` with a run per test
  | M | s3; `hook/wake.test.ts` (A-089 FIFO bound, local `until`, `settlesWithin`), `runtime/start-queue.test.ts`,
  `src/limit-registry.ts:130`, `fake-engine.test.ts:621`, `s8:123` comment | N4 | R-083". §4 item 4: "**Real waiting,
  defined** as (A)–(C) of §1.3 plus any import of `timers/promises`; bounds (D) allowed only through `within`; FIFO
  gates (E) allowed when their writer is the test and the wait is under `until`/`within` or a test signal; (F)–(H) are
  no waiting." §1.3 lists in `test/hook/wake.test.ts` the local `until` (class B, a poll loop) and `settlesWithin`
  (class D, a timer that bounds a wait).
- N4 (the note of `## Tickets` that the inventory maps here, R-111 OP 9): "the A-089 test releases its held settle by
  writing a FIFO …, which blocks with no bound of its own if the engine died after its sends; the scan of waiting in
  tests (T-31 (4)) covers it."
- At `0c48c403`:
  - `test/s3-finish-wake.test.ts` (317 lines, 9 tests): one plant and one coordinator session `coord` made in
    `before` (`:89-93`) with the script "block\n/limen off\nblock\n/limen on\nblock", whose blocks the tests consume
    in order, so each test depends on the ones before it. Tests: `:101`, `:152`, `:196`, `:220`, `:245`, `:295` and
    `:309` assert the wakes the coordinator's session gets (the wake hook through the fake engine); `:255` asserts a
    job record's `origin` after `limen spawn`; `:272` asserts the start queue's order of jobs that `limen spawn`
    queued and `limen stop` stopped.
  - `test/hook/wake.test.ts` (1739 lines): a local `until(check, limit)` that polls every 50 ms (`:222`), used 47
    times; `settlesWithin` (`:695`, used at `:715`); the A-089 test (`:1486`) makes the FIFO `hold-gate` (`:1492`)
    and writes it with `writeFile` (`:1509`), which blocks while no reader has it open; an 18-line opening comment.
  - `test/plant.ts`: `until(dir, check, signal)` (`:1655`) and `within(dir, check, boundMs)` (`:1681`), the kept
    helpers of §4 item 4.
  - Paths of the s3 file outside it: `src/limit-registry.ts:131` (the test of the tool cap), the comments
    `test/fake-engine.test.ts:621` and `test/s8-groups.test.ts:125`, and `test/structure.test.ts`'s `UNPLACED`
    (`:2363`) and `NUMBERED` (`:2484`).

## Change

1. `test/s3-finish-wake.test.ts`'s tests `:101`, `:152`, `:196`, `:220`, `:245`, `:295` and `:309` →
   `test/hook/wake.test.ts`; `:255` and `:272` → `test/cli/spawn.test.ts` (Decision 1). Each moved test gets its own
   run: its own plant, or its own coordinator session with the script its steps need, so no test consumes a block or
   a state another test left (the title's "a run per test", T-29 (3)); a line that waits only to leave the shared
   session idle for the next test goes. Otherwise each keeps its name and body.
2. `test/s3-finish-wake.test.ts` goes with `git rm`; it leaves `UNPLACED` and `NUMBERED` in `test/structure.test.ts`.
3. `test/hook/wake.test.ts` holds no real waiting by §4 item 4: the local `until` and `settlesWithin` go, their calls
   use the plant's `within` (or `until` under the test's signal); the A-089 test's write to `hold-gate` is bounded,
   so a dead reader fails the test instead of blocking it (N4). Its opening is one line on what it tests.
4. `src/limit-registry.ts`: the tool cap's `test.file` names the file the test now stands in; the comments of
   `test/fake-engine.test.ts:621` and `test/s8-groups.test.ts:125` name the new place of the s3 story.

## Out of scope

- The other `s<N>-` files (R-243–R-245), `waitJob` and the scan of waiting over `test/` (R-246).
- The openings of `test/fake-engine.test.ts` and `test/s8-groups.test.ts`, which change by a path in a comment only
  (Decision 2).

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts` → exit 0.
- AC-2: `node --test test/cli/spawn.test.ts test/structure.test.ts test/limit-registry.test.ts test/fake-engine.test.ts` → exit 0.
- AC-3: `git ls-files --error-unmatch test/s3-finish-wake.test.ts` → exit 1.
- AC-4: `git grep -n -e 'async function until(' -e 'function settlesWithin' -e 's3-finish-wake' -- test/hook/wake.test.ts src/limit-registry.ts test/fake-engine.test.ts test/s8-groups.test.ts` → exit 1.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings test/hook/wake.test.ts test/cli/spawn.test.ts test/structure.test.ts src/limit-registry.ts test/fake-engine.test.ts test/s8-groups.test.ts` → exit 0.
- AC-7 (judgment): every s3 test is in the file of its subject with its name and its assertions, on a run of its
  own; `test/hook/wake.test.ts` waits only through the plant's `within` or `until`, and its FIFO write has a bound.

## Migration

None: tests only.

## Risk

- A moved test that relied on the shared session's earlier blocks must set up its own; the gate shows a gap.
- `within` with a bound replaces a 10-second poll: a bound too short for the gate's load is a flaky test, which
  z. 17 makes a finding; the moved tests keep the bounds they had.

## Rollback

`git revert $(git log --format=%H --grep='^R-242:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-118` under D-183 and D-270 (2) (d)): a test goes where the subject of its
   assertions is. The seven wake tests assert what the wake hook gives the coordinator's session through the fake
   engine, so `test/hook/wake.test.ts`, as the inventory proposes; `:255` asserts the record `limen spawn` writes and
   `:272` the order in which spawn's queue starts jobs, and drive no hook in their assertions, so
   `test/cli/spawn.test.ts`, not the inventory's `job/creation` or `runtime/start-queue` (its open choice).
2. 2026-12-15 (settled under D-183): D-270 (2) (a)'s opening line binds the files the moved tests land in;
   `test/fake-engine.test.ts` and `test/s8-groups.test.ts` change by one path in a comment, and R-244 removes
   `test/s8-groups.test.ts` whole, so rewriting their openings here changes no behaviour (KISS).
3. 2026-12-15 (the main session's gate after `DONE`, protocol step 4; settled by `limen-rebuild-118` under D-183): the
   gate (`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-242.gate`) failed 1 of 4290 tests,
   "T-24: in Herdr a coordinator's tab renamed to another name is named the project's folder with its running tail,
   which counts as before" (`test/hook/wake.test.ts:674`): `SyntaxError: Unexpected end of JSON input` at `JSON.parse`
   in the fake Herdr's `calls()` (`test/plant.ts:1883`), called by the test's `renames` check from `within`'s watcher
   (`FSWatcher.settle`, `test/plant.ts:1684`). The change caused it: `within` runs the check on each change of the
   folder, so it reads `calls.jsonl` while the fake appends a line, where the old 50-ms poll seldom did. A fresh
   implementer fixes it at its cause: a reader of a file that a fake appends to reads only whole lines (the text up to
   the last line break), here `calls()` of `test/plant.ts`, and every other check this change put under `within` that
   reads such a file; a check never swallows an error (T-01). `test/plant.ts` joins `## Change` for that reader alone.
   A test fails before the fix: `calls()` of a file whose last line has no line break yet gives the whole lines and
   no error. Then the gate runs again.
