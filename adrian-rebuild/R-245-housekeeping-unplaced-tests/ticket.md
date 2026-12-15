<!-- PL: Ticket R-245 (etap 9, szósta z dziewięciu części R-083 według D-270): testy sprzątania z pliku
`s9-housekeeping` przechodzą do pliku polecenia `seat sweep` i do testów rejestru projektów, a jedenaście innych plików
z listy UNPLACED trafia do plików swoich podmiotów (`cli/land`, `cli/group`, `cli/spec-fix`, `seat/owner-channel`,
`seat/engine-setup` i inne), więc listy UNPLACED i NUMBERED kończą się na zero (warunek T-29 (6)). Decyzja 2 zapisuje
porównanie dwóch testów rejestru pod rywalizacją: nie są duplikatami, więc zostają oba. Stan: napisany 15.12 przy
`d3cb946f`, zrobiony tego samego dnia. -->

# R-245 The housekeeping tests move to the seat sweep's and the registry's files, and every other test file is placed
Vision: V-1

## Problem

- T-29 (`taste.md`), Rule (1), (5), (6): a test file is named after its subject (`test/<area>/<module>.test.ts`,
  mirroring `src/`, or `test/cli/<command>.test.ts`, named from the registry), a file opens with one line on what it
  tests, and "a stage 6 condition: no `test/s<N>-` or `test/u<N>-` files". T-25: one definition of a thing.
- D-270, quoted from `plan.md`: (1) "R-241–R-245 (M) move the `s` files (…; housekeeping and the other unplaced
  files)"; (2) "(a) T-29 (5), one opening line, binds the files the notes name and every file a part writes or moves
  …; (b) `test/cli/<name>.test.ts` names a registry command or a registry group, its words joined by `-`, so the six
  group files (`ticket`, `github`, `group`, `picture`, `research`, `workspace`) and `handoff-show` stay; (c)
  `cli/sweep.test.ts` becomes `cli/seat-sweep.test.ts`, after its command, and `cli/land-refusals.test.ts` joins
  `cli/land.test.ts`, since T-29 (1) names one file per registry name and no source allows an aspect file; (d) a test
  that runs a `limen` command goes to that command's file, a test that drives a hook through the fake engine to the
  hook's file, and a test that calls a module in-process to the module's mirror (T-29 (1)); (e) a test of a test
  helper sits beside its subject in `test/` …, and `test/structure.test.ts` and `test/templates.test.ts`, which test
  the repository rather than a module, are a listed exception with a reason"; (3) "Its technical choices §4 1–8 stand
  as recommended … Its open points: … 3 R-245 compares the two tests and keeps one; … 9 T-29 (6)'s stage-6 condition
  was not met at a0.6.0 and is met by R-245".
- `evidence/inventories/R-083.md`: §7, row R-245: "Housekeeping moves to the seat sweep's and the registry's tests; the
  other unplaced files are placed or listed | M | s9 → `cli/sweep` (or renamed), `project/seat.test.ts`; §1.2's other
  unplaced files per §3 2,3,5 | — | R-083". §1.1: "`s9-housekeeping` (369; 8) | 72, 156, 172, 192, 216, 232
  prune/retire via `limen seat sweep` … and 253 reaper → `test/cli/sweep.test.ts`; 305 registry under contention
  (`workspace init` ×40 + `seat sweep` ×8) → `test/project/seat.test.ts`, which already has 'A-087: 41 processes that
  register at once past a registry lock whose owner is dead leave 41 entries' (`:191`) — a near duplicate (observed)".
  §8 open point 3: "Whether s9:305 duplicates `project/seat.test.ts:191` …: not compared line by line." §4 item 4:
  "**Real waiting, defined** as (A)–(C) of §1.3 plus any import of `timers/promises`; … FIFO gates (E) allowed when
  their writer is the test and the wait is under `until`/`within` or a test signal". §4 item 7: "each moved test gets
  its own plant/run (N1's rule), or a story stays one test file at its subject with a `before` setup and no test
  reading another's state."
- Notes of `## Tickets`: the inventory maps none to R-245. R-019's note (done): "`test/s9-housekeeping.test.ts:135`
  stays, and a registry test asserts 41 entries after 41 concurrent registrations with a dead lock owner" (s9's `:135`
  then is `:305` now).
- At `d3cb946f`:
  - `test/structure.test.ts`: `UNPLACED` (`:2362-2375`) lists twelve files, each "R-245", under "The list may only
    shrink, and R-245 brings it to zero"; `NUMBERED` (`:2480`) is `["test/s9-housekeeping.test.ts"]`, "R-245 ends
    it"; the tests "T-29: every test file sits at its subject, except the listed ones" (`:2467`) and "T-29: no test
    file is named s<N>- or u<N>-, except the listed ones" (`:2504`). `REPOSITORY_TESTS` (`:2354`) holds the two files
    of D-270 (2) (e). The placement rule's own test (`:2421`) uses three of the twelve paths as data of its fixture.
  - `test/s9-housekeeping.test.ts` (369 lines, 8 tests): one plant `p` made in `before` (`:35-39`), with this process
    registered as its coordinator, which `:72`, `:253` and `:305` share; `:147-152` only ready `p` for the later
    tests. `survivors` (`:50-58`) polls every 50 ms through `node:timers/promises` (`:8`, `:54`); `:141` writes the
    FIFO `prepare-gate` with `writeFile`, which blocks while no reader has it open. `:156-:248` make their own plants.
  - The other eleven files of `UNPLACED`, each with its subject:
    - `test/group-extensions.test.ts` (256 lines, 5 tests): each runs `limen group start` with extension selections.
    - `test/picture/serve.test.ts` (5): `servePicture` of `src/picture/picture-serve.ts`, in-process.
    - `test/project/lanes.test.ts` (12): `src/spec/lanes.ts`, in-process.
    - `test/runtime/pi-stores.test.ts` (6): Pi's own stores, from the vendored copy, on the agent folders that
      `runEngine` of `seat/engine-setup.ts` makes in a fixture (`engine-setup-fixture.ts`).
    - `test/seat/land-owner.test.ts` (19): the owner channel's action `land-owner` (`seat/owner-channel.ts`)
      end to end: its record, the owner step (`src/runtime/owner-step.ts`, `:198`, `:218`, `:370`) that takes the
      record into `main`, and the channel's next run that publishes it.
    - `test/spec/board-view.test.ts` (18): `generateBoard` of `src/spec/board.ts` in-process (`:162-:257`, 7 tests)
      and `limen spec fix` (`:278-:496`, 11 tests); the board's header reads "Generated by limen spec fix".
      `test/cli/board.test.ts` (`limen board`, `src/commands/board-view.ts`) holds the basename `board.test.ts`, and
      "runtime remains dependency-free and TypeScript basenames stay unambiguous" (`test/structure.test.ts:28`)
      fails when two tracked `.ts` files share a basename.
    - `test/spec/imports.test.ts` (2): A-048's scan of the imports of `src/` and `hook/`.
    - `test/cli/land-refusals.test.ts` (1311 lines, 51 tests): `limen land`'s refusals; `test/cli/land.test.ts`
      (1150 lines) opens with 7 lines; both define `ticketJob` and `plannedText`.
    - `test/cli/old-hosted.test.ts` (4): `:62` `limen status` and `limen show <id>` of an old hosted job; `:81` the
      wake hook on the fake engine; `:109` `matchedGithubJob` of `src/integrations/github-review.ts`, in-process; `:159`
      `limen group status`. `HOSTED_FILES` and `addHostedFiles` serve `:62`, `:81` and `:109`.
    - `test/cli/old-names.test.ts` (47): the table of `src/old-names.ts`; the commands it runs are removed ones.
    - `test/cli/sweep.test.ts` (65): `limen seat sweep`.
  - Paths of these files outside them: `src/limit-registry.ts:93`, `:414`, `:543`, `:551`, `:1106`, `:1120`
    (`test.file` links that `test/limit-registry.test.ts` reads); `test/registry.test.ts:235` (`spec fix`'s file) and
    `:746-753` (`WITHOUT_SNAPSHOT` entries of `test/cli/old-names.test.ts`); the comments `src/spec/map-check.ts:9` and
    `test/cli/land.test.ts:934`; `test/cli/old-hosted.test.ts:110`'s temporary prefix `limen-old-hosted-`.
  - Openings (lines of the leading comment): `test/cli/land.test.ts` 7, `test/seat/engine-setup.test.ts` 4,
    `test/seat/owner-channel.test.ts` 3, `test/project/lanes.test.ts` 3, `test/project/seat.test.ts` 2,
    `test/spec/board-view.test.ts` 2; the other target files 1.

## Change

1. `test/cli/sweep.test.ts` moves with `git mv` to `test/cli/seat-sweep.test.ts` (D-270 (2) (c)).
2. `test/s9-housekeeping.test.ts`: `:72`, `:156`, `:172`, `:192`, `:216`, `:232` and `:253` →
   `test/cli/seat-sweep.test.ts`; `:305` → `test/project/seat.test.ts` (Decisions 1, 2). Each keeps its assertions and
   its name, but `:305`'s (Decision 2). No test reads a state another left (Decision 3); the lines that only ready a
   shared plant for a later test go. Then the file goes with `git rm`.
3. `test/cli/land-refusals.test.ts`'s tests join `test/cli/land.test.ts` (D-270 (2) (c)); the file goes with `git rm`.
4. `test/group-extensions.test.ts`'s tests join `test/cli/group.test.ts` (Decision 1); the file goes with `git rm`.
5. `test/picture/serve.test.ts` moves with `git mv` to `test/picture/picture-serve.test.ts`.
6. `test/project/lanes.test.ts` moves with `git mv` to `test/spec/lanes.test.ts`.
7. `test/runtime/pi-stores.test.ts`'s tests join `test/seat/engine-setup.test.ts` (Decision 1); the file goes with
   `git rm`.
8. `test/seat/land-owner.test.ts`'s tests join `test/seat/owner-channel.test.ts` (Decision 1); the file goes with
   `git rm`.
9. `test/spec/board-view.test.ts` moves with `git mv` to `test/cli/spec-fix.test.ts` (Decision 1).
10. `test/spec/imports.test.ts`'s two tests join `test/structure.test.ts` (Decision 1); the file goes with `git rm`.
11. `test/cli/old-hosted.test.ts`'s tests move by subject (Decision 1): `:62` → `test/cli/show.test.ts`, `:81` →
    `test/hook/wake.test.ts`, `:109` → the new file below, whose temporary prefix names its subject, `:159` →
    `test/cli/group.test.ts`; the file goes with `git rm`. The new file is
    `test/integrations/github-review.test.ts`.
12. `test/cli/old-names.test.ts` moves with `git mv` to `test/old-names.test.ts` (Decision 1).
13. `test/structure.test.ts`: `UNPLACED` and `NUMBERED` go, now empty; the placement test asserts that the files no
    form places are exactly `REPOSITORY_TESTS`'s, the number test that no file of `test/` is named `s<N>-` or
    `u<N>-`, and neither name says "except the listed ones" any more. The placement rule's own test keeps its data.
14. The paths outside the files (Problem): `src/limit-registry.ts`'s six links name the files the tests now sit in,
    with the same titles; `test/registry.test.ts`'s `spec fix` entry and `WITHOUT_SNAPSHOT` entries name
    `test/cli/spec-fix.test.ts` and `test/old-names.test.ts`; the two comments name the new paths.
15. A helper that more than one file now needs is defined once, in `test/plant.ts`, or the file uses the one there
    already (T-25, as R-243 and R-244 Decision 2): `HOSTED_FILES` and its writers among them. Where a merge brings two
    helpers of one name into one file, each is defined once: one helper where both do the same, otherwise each named
    by what it makes.
16. Every file this ticket writes or moves opens with one line on what it tests (D-270 (2) (a)).

## Out of scope

- Splitting a moved test into one test per mechanism (T-29 (3)): R-248's, for the tests its notes name; s9's `:72`
  and `:253` keep their content.
- `waitJob`, and the scan of real waiting over `test/` (R-246); waits in the merged files other than s9's lines.
- The openings of files this ticket neither writes nor moves.

## Acceptance

- AC-1: `node --test test/structure.test.ts test/limit-registry.test.ts test/registry.test.ts` → exit 0.
- AC-2: `node --test test/cli/seat-sweep.test.ts test/project/seat.test.ts` → exit 0.
- AC-3: `node --test test/cli/land.test.ts` → exit 0.
- AC-4: `node --test test/cli/group.test.ts test/cli/show.test.ts test/hook/wake.test.ts test/integrations/github-review.test.ts` → exit 0.
- AC-5: `node --test test/picture/picture-serve.test.ts test/spec/lanes.test.ts test/seat/engine-setup.test.ts test/seat/owner-channel.test.ts test/cli/spec-fix.test.ts test/old-names.test.ts` → exit 0.
- AC-6: `git ls-files --error-unmatch test/s9-housekeeping.test.ts` → exit 1.
- AC-7: `git grep -n -E 's9-housekeeping|group-extensions|land-refusals|old-hosted|spec/board-view|pi-stores|land-owner\.test|spec/imports|picture/serve\.test|project/lanes|cli/sweep\.test|cli/old-names' -- src hook seat bin docs test ':!test/structure.test.ts'` → exit 1.
- AC-8: `git grep -n -e 'timers/promises' -e 'delay(' -- test/cli/seat-sweep.test.ts test/project/seat.test.ts` → exit 1.
- AC-9: `npx tsc --noEmit` → exit 0.
- AC-10: `npx biome check --error-on-warnings test/structure.test.ts test/registry.test.ts test/plant.ts test/cli/seat-sweep.test.ts test/project/seat.test.ts test/cli/land.test.ts test/cli/group.test.ts test/cli/show.test.ts test/hook/wake.test.ts test/integrations/github-review.test.ts test/picture/picture-serve.test.ts test/spec/lanes.test.ts test/seat/engine-setup.test.ts test/seat/owner-channel.test.ts test/cli/spec-fix.test.ts test/old-names.test.ts src/limit-registry.ts src/spec/map-check.ts` → exit 0.
- AC-11 (judgment): every test of the twelve files is in the file Change names, with its name (but `:305`'s, Decision
  2) and its assertions, and the count of tests is the same before and after (`outcome.md` gives both counts); each
  of s9's eight tests and old-hosted's four passes when run alone (`node --test --test-name-pattern=<its name>
  <file>` → 1 test, 1 pass; `outcome.md` lists the twelve runs); no s9 test reads a state another left; s9's moved
  tests wait only through the plant's `until`, `within`, `release` and `waitJob`, a test signal or an `r+` FIFO; each
  helper is defined once (Change 15); every file of Change 16 opens with one line.

## Migration

None: tests only, and `src/limit-registry.ts`'s links, which `test/limit-registry.test.ts` reads.

## Risk

- A merge brings two helpers of one name, or two imports of one module, into one file: `tsc` and Biome show it.
- A moved s9 test that relied on the shared plant's earlier state must make its own; the gate shows a gap.

## Rollback

`git revert $(git log --format=%H --grep='^R-245:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-120` under D-183 and D-270 (2) (b)–(e), as R-241–R-244 Decision 1): a test
   goes where the subject of its assertions is.
   - s9's seven tests at `:72`–`:253` run `limen seat sweep` and assert its daily prune, its retire and its reap →
     `test/cli/seat-sweep.test.ts` (D-270 (2) (c), (d)); `:253`'s wakes are the reap's and the stop's ends.
   - `group-extensions`' five tests run `limen group start` → `test/cli/group.test.ts`, the registry group's file,
     where R-244 Decision 1 put `group start`'s other tests; a `cli/group-start.test.ts` would give one command two
     files, which D-270 (2) (c)'s "one file per registry name" refuses.
   - `picture/serve` → `test/picture/picture-serve.test.ts` and `project/lanes` → `test/spec/lanes.test.ts`, the
     mirrors of the modules they call in-process.
   - `pi-stores` → `test/seat/engine-setup.test.ts`: no module of Limen is Pi's store; what its tests hold Pi's stores
     against is the agent folders and links that `seat/engine-setup.ts`'s install makes, which they make with
     `runEngine` and the fixture of that file's tests.
   - `land-owner` → `test/seat/owner-channel.test.ts`: every test drives the action `land-owner` of
     `seat/owner-channel.ts`; `:198`, `:218` and `:370` assert that the owner step takes the record that action wrote,
     with the channel's run on both sides, while `test/runtime/owner-step.test.ts` tests the step on records it writes
     by hand; moving the three would put the channel's fixture in two files (T-25) with no change in what any test
     checks.
   - `spec/board-view` → `test/cli/spec-fix.test.ts`: eleven of its tests run `limen spec fix`, and the other seven
     test the board that command writes, whose header names it as the board's generator; their mirror,
     `test/spec/board.test.ts`, would share its basename with `test/cli/board.test.ts`, which `test/structure.test.ts`
     refuses.
   - `spec/imports` → `test/structure.test.ts`: a scan of the repository's imports, as the scans there are, so no
     third repository file (D-270 (2) (e)).
   - `old-hosted`: `:62` → `test/cli/show.test.ts` (its two reads, `show <id>` the one that reads the job's folder whose
     files it adds; the file opens with one line already); `:81` → `test/hook/wake.test.ts`; `:109` →
     `test/integrations/github-review.test.ts`, the mirror of `src/integrations/github-review.ts`; `:159` →
     `test/cli/group.test.ts`.
   - `cli/old-names` → `test/old-names.test.ts`: its tests assert the refusals of the table in `src/old-names.ts`, for
     commands the registry no longer holds.
2. 2026-12-15 (settled under D-183 and D-186, from the two tests at `d3cb946f`; D-270 (3)'s open point 3): s9's
   `:305` and `test/project/seat.test.ts:191` are no duplicates. `:191` holds a dead lock of the current form (a
   record with a pid, a boot and a token) while 41 in-process `registerProject` calls meet it. `:305` holds an older
   Limen's lock folder, with a dead owner, a dead reclaimer's marker and an mtime of 1970, which `src/lock.ts` reads
   as a folder lock (`readLock`), while 40 `limen workspace init` and 8 `limen seat sweep` processes meet it; the
   sweeps also drop two registered folders that are gone (`sweepSeat`, `src/runtime/sweeping.ts`), and no other test
   checks that drop. D-270 (3)'s "keeps one" rests on the inventory's "a near duplicate (observed)", which §8 open
   point 3 left uncompared; keeping one would lose the older folder under contention or the drop, and R-019's note
   kept the CLI test beside the registry test on purpose. Both stay: `:305` moves to `test/project/seat.test.ts`, the
   registry's mirror, with its own plant, and its name says what differs from `:191`: the older Limen's lock folder,
   the workspaces' registrations and the sweeps' drop of the gone folders.
3. 2026-12-15 (settled under D-183, D-270 (3), §4 items 4 and 7): each moved s9 test makes its own plant, and `:72`,
   `:253` and `:305` register this process as their plant's coordinator where they need it; `:147-152`'s worktree
   removal and abandon, which only ready the shared plant for later tests, go, but a release that lets a blocked job
   end stays. `survivors`' 50 ms poll gives way to the plant's `within` over a folder the test watches, with the same
   bound (`ORPHAN_EXIT_MS`), and `node:timers/promises` leaves the file; `:141`'s FIFO write goes through an `r+`
   open, as R-242 did, so a dead reader fails the test instead of blocking it.
