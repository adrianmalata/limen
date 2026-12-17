<!-- PL: Ticket R-259 (etap 9, z D-279): słowo plant znika z `test/` tam, gdzie nazywa projekt, który buduje test:
moduł `test/plant.ts` i jego test dostają nazwę od projektu testowego, a identyfikatory, komentarze i tytuły testów
mówią project (T-18). Zmiana mechaniczna, przed R-085, żeby recenzja R-085 nie była recenzją zmiany nazw. Stan: napisany
17.12, sprawdzony przy `ae60fadf`, `ready`. -->

# R-259 The word plant leaves `test/`: the test fixture module and its names say project
Vision: V-7

## Problem

- T-18: "Terms: plant → project"; its Check: "the T-14 script rejects plant, pulse, cabinet, doorbell, bell and keeper
  in user-facing text and in identifiers". D-146 (2): R-085 "renames T-18's code identifiers left at its time … and
  adds T-18's check". D-279 (2): "The word plant in `test/` (`test/plant.ts` and about 2000 uses in 144 files) …: a new
  ticket R-259 … renames it to T-18's "project" before R-085, which depends on it, so R-085's review is not a review of
  a mechanical rename."
- At `a1d69592` (`git grep -h -o -i -E "\w*plant\w*" -- test`): `plant` 1683, `Plant` 434, `groupPlant` 48, `planted` 45,
  `plantFile` 31, `plantedJob` 20, `plainPlant` 11, `plantWithStateToClose` 9, `heldPlant` 9, `claimPlant` 9, and
  more, in 144 files; `test/plant.ts` exports `plant()` and the type `Plant`, which nearly every test file imports
  (`import { … plant, type Plant … } from "../plant.ts"`); `test/plant.test.ts` tests it.
- Not the test's project: `PLANT_LIMITS`, `PLANT_ROUTES`, `PLANT_ROUTE`, `plantLimits` and the other names `test/`
  imports from `src/` (R-085 renames them with `src/`), and Picture's node kind `plant` (`kind: plant` in a map's
  files, `src/picture/picture-model.ts` `KINDS`), data a project's map holds, which R-085 renames with its migration
  (D-279 (1)).

## Change

1. The module `test/plant.ts` is renamed to `test/test-project.ts` and its test to the new file
   `test/test-project.test.ts`; `plant()` becomes `testProject()`, `Plant` becomes `TestProject`, and every import
   follows (settled in `## Decisions` 1).
2. Every other identifier, comment and test title in `test/` whose plant names the project a test builds says project
   in the same way (`groupPlant` → `groupProject`, `plantFile` → `projectFile`, `planted` → the word that says what
   happened, such as `made`), so that no name of `test/` keeps the word for that meaning.
3. No behaviour changes: no assertion, fixture value or test body changes beyond the names; the names `test/` imports
   from `src/` and Picture's node kind stay for R-085.

## Out of scope

- `src/`, `hook/`, `seat/`, `bin/`, `templates/` and `docs/` (R-085, R-081), and the names `test/` imports from them.
- Picture's node kind `plant` and the fixtures that hold it (`test/picture/`, the node `test/test-project.ts` writes for
  a map): R-085 with its migration.

## Acceptance

- AC-1: `git grep -n -F 'plant.ts' -- test` → exit 1 (no match).
- AC-2: `git grep -n -w -E 'Plant|groupPlant|plantFile|plantedJob|heldPlant|claimPlant' -- test` → exit 1 (no match).
- AC-3: `node --test test/test-project.test.ts test/cli/spawn.test.ts test/cli/status.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings test` → exit 0.
- AC-6 (judgment): every remaining `plant` in `test/` is a name imported from `src/` or Picture's node kind; the diff
  changes names only.

## Migration

None: tests only.

## Risk

- A mechanical rename across 144 files can catch a word that is no name of the test's project (Picture's node kind, a
  name from `src/`); AC-6 and the review read each remaining use, and the gate's full run proves nothing broke.

## Rollback

`git revert $(git log --format=%H --grep='^R-259:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, settled by `limen-rebuild-127` under D-183 and D-186; Adrian's to overturn) The names are
   `test/test-project.ts`, `testProject()` and `TestProject`: T-18 gives "project", and a bare `test/project.ts` would
   stand beside the folder `test/project/`, the tests of `src/project/`, and read as one of them.
