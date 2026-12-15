<!-- PL: Ticket R-243 (etap 9, czwarta z dziewięciu części R-083 według D-270): opowieść o sterowaniu i kontekście z
pliku `s4-steering` przechodzi do plików swoich podmiotów: `test/cli/init.test.ts`, `test/hook/communication.test.ts`,
`test/hook/steering.test.ts` i `test/cli/continue.test.ts`. Każdy test dostaje własny przebieg (notatka N1: pary testów
dzieliły folder przebiegu przez zmienne pliku, więc drugi z pary padał uruchomiony sam). Stan: napisany 15.12 przy
`8a8359f9`, do pracy delegowanej. -->

# R-243 The steering story moves to the files of its hooks and commands, each test with its own run
Vision: V-1

## Problem

- T-29 (`taste.md`), Rule (1), (3), (5), (6): a test file named after its subject (`test/<area>/<module>.test.ts` or
  `test/cli/<command>.test.ts`), one mechanism per test, a one-line opening, no `test/s<N>-` files.
- D-270, quoted from `plan.md`: (1) "R-241–R-245 (M) move the `s` files (spawn, Herdr and doorbell; the finish and
  wake story; the steering story; …)"; (2) "(a) T-29 (5), one opening line, binds the files the notes name and every
  file a part writes or moves …; (d) a test that runs a `limen` command goes to that command's file, a test that drives
  a hook through the fake engine to the hook's file, and a test that calls a module in-process to the module's mirror
  (T-29 (1))"; (3) "Its technical choices §4 1–8 stand as recommended".
- `evidence/inventories/R-083.md`: §7, row R-243: "The steering story moves to `hook/steering`, `hook/communication`,
  `cli/init` and `cli/continue`, each test with its own run | M | s4; those four files | N1 | R-083". §1.1: "94 second
  `init` → `cli/init.test.ts`; 126 A-037, 131 A-086, 229, 238 → `hook/communication.test.ts`; 152, 174, 205 `steer` →
  `hook/steering.test.ts` or a new `cli/steer.test.ts`; 247 `continue` → `cli/continue.test.ts`. 126/131 read `coord`
  set by 94; 229/238/247 read `parent` set by 152". §4 item 7: "each moved test gets its own plant/run (N1's rule)".
- N1 (the note of `## Tickets` that the inventory maps here, R-039 review round 3, note 2): "the paired tests of
  `test/s4-steering.test.ts` share a run folder through a file-level variable (`coord`, `parent`), so the second of a
  pair fails on a missing file when run alone; the rewrite gives each test its own run (R-039 `outcome.md` → Open
  points 8)."
- At `8a8359f9`:
  - `test/s4-steering.test.ts` (268 lines, 9 tests): one plant made in `before` (`:57-81`), which commits the
    project's guidance (styleguide, communication register, vision, board) and an old hook copy
    `.pi/extensions/limen-communication.ts`, republishes the published copy (R-133) and writes two extension files
    `first.ts` and `second.ts` with mode `0o644` (R-128). File-level `coord` (`:54`) is set by `:94` and read by
    `:126` and `:131`; file-level `parent` (`:52`) is set by `:152` (spawned with `--extension first --priority 3`
    only for `:247`'s sake) and read by `:229`, `:238` and `:247`.
  - Tests: `:94` runs `limen init` a second time, then a coordinator Pi session with `coordinatorHooks()` and what
    `.pi/extensions` still holds, and asserts each guidance source once in the model's first view and the copies
    gone; `:126` (A-037) asserts the coordinator's first call ends with the board digest after the turn cue; `:131`
    (A-086) asserts the system prompt the coordinator's hooks return holds no guidance source; `:152`, `:174` and
    `:205` assert what the steering hook delivers to a running worker's engine after `limen steer` (and `:152` the
    refusal of a late steer); `:229` and `:238` assert the worker's first model call and system prompt; `:247`
    asserts what `limen continue` starts from the parent.
  - The board digest, the turn cue, the context message and the system prompt come from `hook/communication.ts`
    (`CUE_TYPE` `:68`, `BOARD_TYPE` `:72`); steers from `hook/steering.ts`.
  - Target openings: `test/hook/steering.test.ts` 4 lines, `test/hook/communication.test.ts` 1 line,
    `test/cli/init.test.ts` 4 lines, `test/cli/continue.test.ts` 9 lines.
  - `test/structure.test.ts`: `UNPLACED` (`:2363`) and `NUMBERED` (`:2483`) list `test/s4-steering.test.ts`.
  - No path outside the file names it but `test/structure.test.ts` and the records of `adrian-rebuild/` (`git grep -n
    s4-steering -- src hook seat bin docs test`).

## Change

1. `test/s4-steering.test.ts`'s tests move by the subject of their assertions (Decision 1): `:94` →
   `test/cli/init.test.ts`; `:126`, `:131`, `:229` and `:238` → `test/hook/communication.test.ts`; `:152`, `:174` and
   `:205` → `test/hook/steering.test.ts`; `:247` → `test/cli/continue.test.ts`. Each keeps its name and its assertions.
2. Each moved test gets its own run (N1): its own plant, or its own coordinator session or job on a plant it makes,
   with the files its assertions need, so no test reads a folder, a job or a variable another test left. A flag a test
   passed only for a later test's sake goes (`:152`'s `--extension first --priority 3`); the test that needs it
   (`:247`) passes it to its own parent job.
3. The setup that more than one target file needs (the project's guidance committed and republished; a coordinator
   session run once with the coordinator hooks and its folder) is defined once, in `test/plant.ts`; a setup one file
   needs stays in that file (Decision 2). The markers lose their `-s4` suffix.
4. `test/s4-steering.test.ts` goes with `git rm`; it leaves `UNPLACED` and `NUMBERED` in `test/structure.test.ts`.
5. The four target files open with one line on what they test (D-270 (2) (a)).

## Out of scope

- The other `s<N>-` files (R-244, R-245), `waitJob` and the scan of waiting over `test/` (R-246).
- Splitting a moved test into one test per mechanism (`:152` asserts the delivery and the late refusal): the move keeps
  each test's name and body; the splits T-29 (3) asks for are R-248's, for the tests its notes name.

## Acceptance

- AC-1: `node --test test/hook/steering.test.ts` → exit 0.
- AC-2: `node --test test/hook/communication.test.ts` → exit 0.
- AC-3: `node --test test/cli/init.test.ts test/cli/continue.test.ts test/structure.test.ts test/plant.test.ts` → exit 0.
- AC-4: `git ls-files --error-unmatch test/s4-steering.test.ts` → exit 1.
- AC-5: `git grep -n -e 's4-steering' -e 'marker-s4' -- test/hook/steering.test.ts test/hook/communication.test.ts test/cli/init.test.ts test/cli/continue.test.ts test/plant.ts test/structure.test.ts` → exit 1.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings test/hook/steering.test.ts test/hook/communication.test.ts test/cli/init.test.ts test/cli/continue.test.ts test/plant.ts test/structure.test.ts` → exit 0.
- AC-8 (judgment): every s4 test is in the file of its subject with its name and its assertions, and each passes when
  run alone (`node --test --test-name-pattern=<its name> <file>` → 1 test, 1 pass; `outcome.md` lists the nine runs);
  no moved test reads a file-level variable another test sets; the four target files open with one line.

## Migration

None: tests only.

## Risk

- A moved test that relied on the shared plant's earlier state must set up its own; the gate shows a gap.
- Eight more plants and runs in the gate add their start time (each plant about a second on this laptop).

## Rollback

`git revert $(git log --format=%H --grep='^R-243:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-119` under D-183 and D-270 (2) (d), as R-242 Decision 1): a test goes where
   the subject of its assertions is. `:94` runs `limen init` and asserts what a second init leaves, so
   `test/cli/init.test.ts`. `:126`, `:131`, `:229` and `:238` assert what `hook/communication.ts` gives a model through
   the fake engine (the context message, the turn cue, the board digest, the system prompt), so
   `test/hook/communication.test.ts`. `:152`, `:174` and `:205` assert what `hook/steering.ts` delivers to a running
   worker's engine, so `test/hook/steering.test.ts`, not a new `test/cli/steer.test.ts` (the inventory's open choice);
   `limen steer` there only feeds the hook. `:247` asserts what `limen continue` starts, so `test/cli/continue.test.ts`.
2. 2026-12-15 (settled under D-183 and T-25): `test/plant.ts` holds the test helpers that more than one test file
   uses (`plant`, `spawnJob`, `registerThisProcess`, `republish`), so the guidance setup and the coordinator session's
   run that `test/cli/init.test.ts` and `test/hook/communication.test.ts` both need go there, once; `asCoordinator`
   (only `test/hook/steering.test.ts`) and the extension files `first.ts` and `second.ts` (only
   `test/cli/continue.test.ts`) stay in their file.
