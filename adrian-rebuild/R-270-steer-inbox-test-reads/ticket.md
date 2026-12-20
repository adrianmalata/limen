<!-- PL: Ticket R-270 (etap 9, przed tagiem a1.0.0, D-287): testy czytają skrzynkę steerów joba tylko po nazwach
numerowanych wpisów, tak jak hook, a nie każdy plik folderu, bo zapis `atomicWrite` z `exclusive` zostawia na chwilę plik
tymczasowy obok wpisu (znalezisko A-121, medium). Jeden pomocnik testów dla trzech miejsc (`test/cli/spawn.test.ts`,
`test/runtime/wrapper.test.ts`, `test/hook/wake.test.ts`) i test, który pada przed zmianą. Stan: napisany 20.12 przez
`limen-rebuild-132`, zamknięty. -->

# R-270 Tests read a job's steer inbox by its numbered entries
Vision: V-9

## Problem

- A-121 (medium, `audit.md`; Decision: "fix — R-270 (D-287)"): R-268's gate (`node_modules/.rebuild-review/R-268.gate`,
  4642 of 4643) failed "a spawn from an environment that holds LIMEN_TIMEOUT_MS=1000 starts a job on its route's time
  limit, which outlives 1 s" (`test/cli/spawn.test.ts:137`): the inbox held the deadline steer twice, `[true, true]`
  for `[true]`. The test lists every file of the job's `steer/inbox` (`test/cli/spawn.test.ts:146-148`).
  `enqueueSteer` writes an entry with `atomicWrite(…, { exclusive: true })` (`src/job/steer-inbox.ts:57`), which
  writes the temp `<target>.<pid>.<hex>.tmp` in the same folder, links it onto the target and only then removes it
  (`src/atomic-write.ts:78`, `:107-109`), so a listing between the link and the removal sees the same envelope under
  two names; one before the link sees the temp alone. The steering hook reads only the names `/^\d+$/`
  (`hook/steering.ts:593`), as `src/job/steer-inbox.ts` does (`:105`, `:146`), so Limen delivers the steer once; only
  the test counts the temp.
- The same listing: `inboxSteers` (`test/runtime/wrapper.test.ts:111-115`), which reads each file it lists, so a temp
  removed between the listing and the read fails with `ENOENT`; and the wait and the final read of the inbox in
  `test/hook/wake.test.ts:2046-2066`.
- D-029: "A test that failed even once without a change of the code it runs is a finding; nobody runs it again to get
  a green gate (z. 17)." D-287 settles this one by D-133's method.

## Change

1. One helper of the tests gives the texts of a job's inbox entries, the names `/^\d+$/` in their numeric order, as
   the hook reads them; a temp of `atomicWrite` beside an entry is not an entry. It lives in an existing helper module
   of `test/` that the three files can import (the implementer picks it and says which in `outcome.md`).
2. `test/cli/spawn.test.ts`, `test/runtime/wrapper.test.ts` and `test/hook/wake.test.ts` read the inbox through it, in
   their waits and in their assertions.
3. A test of the helper, written first and failing at the start commit: an inbox that holds the entry `0001`, a temp
   named as `atomicWrite` names one (`0001.<pid>.<hex>.tmp`, `TEMPORARY_NAME` of `src/atomic-write.ts`) with the same
   envelope, and a folder's ready mark or any other name, gives the one envelope of `0001`.

## Out of scope

- `atomicWrite` and `enqueueSteer`: the link and the removal stay as they are; Limen's readers already skip the temp.
- Tests that read an inbox no writer writes while they read it (`test/cli/steer.test.ts`, `test/hook/steering.test.ts`,
  `test/job/steer-delivery.test.ts`, `test/job/wake-text.test.ts`, `test/job/finalize.test.ts`).

## Acceptance

- AC-1: `node --test test/cli/spawn.test.ts test/runtime/wrapper.test.ts test/hook/wake.test.ts` → exit 0.
- AC-2: `git grep -n -F 'readdirSync(inbox)' -- test/cli/spawn.test.ts test/runtime/wrapper.test.ts test/hook/wake.test.ts` → exit 1 (no match).
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings test` → exit 0.
- AC-5 (judgment): the helper's test of Change 3 fails at the start commit (the implementer's in-tree run, D-276 (4),
  since `fails-before.mjs` copies every changed test over HEAD) and passes after; the helper selects entries by the
  hook's rule and orders them by number; no test of this ticket sleeps or retries (T-31).

## Migration

None: tests only.

## Risk

- A test that meant to see a temp would now miss it; none of the three does.

## Rollback

`git revert $(git log --format=%H --grep='^R-270:' adrian-rebuild --)`.

## Decisions
