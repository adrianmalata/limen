<!-- PL: Ticket R-259 (etap 9, z D-279): słowo plant znika z `test/` tam, gdzie nazywa projekt, który buduje test:
moduł `test/plant.ts` i jego test dostają nazwę od projektu testowego, a identyfikatory, komentarze i tytuły testów
mówią project (T-18). Zmiana mechaniczna, przed R-085, żeby recenzja R-085 nie była recenzją zmiany nazw. Narzędzie
pomiaru kontekstu (`role-context.mjs`) ładuje nowy moduł, a dla refów sprzed R-259 stary (Decyzja 2). Stan: napisany
17.12, uzupełniony w nocy przy `414f253d`, `active`. -->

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
- Not the test's project: `PLANT_LIMITS`, `PLANT_ROUTES`, `plantLimits`, `PlantLimits` and the other names `test/`
  imports from `src/` (R-085 renames them with `src/`), and Picture's node kind `plant` (`kind: plant` in a map's
  files, `src/picture/picture-model.ts` `KINDS`; `NO_PLANT_FILES` of `test/picture/picture-model/map-dataset.ts`, a
  map with no node of that kind), data a project's map holds, which R-085 renames with its migration (D-279 (1)).
  `planTicketMigration` is no plant at all (plan + Ticket); a case-blind grep finds it.
- Checked again at `414f253d` (R-255 and R-256 changed 25 files of `test/` since `ae60fadf`): 145 files; `PLANT_ROUTE`
  (`test/plant.ts:714`), `PLANT_TASK`, `PLANT_MAX_JOBS`, `PLANT_GATE` and `PLANT_TICKET` are `test/plant.ts`'s own, and
  `PLANT_CRITERIA` (`test/cli/continue.test.ts:1156`) and `PLANT_NAMES` (`test/cli/spawn.test.ts:3292`) name the
  test's project, so Change 2 takes them; `test/plant.test.ts:243` loads the module by its file name.
- Outside `test/`, the rebuild's measuring tool loads the module by name: `adrian-rebuild/tools/role-context.mjs:53`
  (`PLANT_MODULE = "test/plant.ts"`) imports a ref's `test/plant.ts` and calls its `plant()` and `republish()`
  (`plantFixture`, `:151-188`) for every ref from R-127 on. `adrian-rebuild/tools/test-context-size.mjs` runs it on
  the working tree's code in the gate, so the rename alone fails the gate; and `context-size.mjs` still has to measure
  the refs before R-259, `a0.8.0` among them, the "before" of stage 9's close. `adrian-rebuild/tools/gate.mjs:90`'s
  comment names `test/plant.ts`.

## Change

1. The module `test/plant.ts` is renamed (`git mv`) to `test/test-project.ts` and its test `test/plant.test.ts` to
   the new file `test/test-project.test.ts`; `plant()` becomes `testProject()`, `Plant` becomes `TestProject`, and
   every import follows (settled in `## Decisions` 1).
2. Every other identifier, comment and test title in `test/` whose plant names the project a test builds says project
   in the same way (`groupPlant` → `groupProject`, `plantFile` → `projectFile`, `planted` → the word that says what
   happened, such as `made`), so that no name of `test/` keeps the word for that meaning.
3. No behaviour changes: no assertion, fixture value or test body changes beyond the names; the names `test/` imports
   from `src/` and Picture's node kind stay for R-085.
4. The measuring tool follows the rename and keeps the older refs (settled in `## Decisions` 2):
   `adrian-rebuild/tools/role-context.mjs` loads a ref's `test/test-project.ts` and calls its `testProject()` when the
   ref holds that file, and otherwise `test/plant.ts` and its `plant()`, as for every ref from R-127 to R-258; its
   names of that fixture say project. `adrian-rebuild/tools/test-context-size.mjs` keeps its runs (the working tree
   gives the new name) and adds one at `a0.8.0`, a ref with the old name, whose report has a row for each role.
   `adrian-rebuild/tools/gate.mjs`'s comment names the new module, and `adrian-rebuild/tools/gate-env.mjs`'s comment
   says test projects (Decision 3 (d)).

## Out of scope

- `src/`, `hook/`, `seat/`, `bin/`, `templates/` and `docs/` (R-085, R-081), and the names `test/` imports from them.
- The citations of `test/plant.ts` in `adrian-rebuild/evidence/`, `taste.md`, `state-log.md` and closed tickets: each
  cites a ref that holds it.
- Picture's node kind `plant` and the fixtures that hold it (`test/picture/`, the node `test/test-project.ts` writes for
  a map): R-085 with its migration.

## Acceptance

- AC-1: `git grep -n -F 'plant.ts' -- test` → exit 1 (no match).
- AC-2: `git grep -n -w -E 'Plant|groupPlant|plantFile|plantedJob|heldPlant|claimPlant' -- test` → exit 1 (no match).
- AC-3: `node --test test/test-project.test.ts test/cli/spawn.test.ts test/cli/status.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings test` → exit 0.
- AC-6: `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0.
- AC-7 (judgment): every remaining `plant` in `test/` is a name imported from `src/` or Picture's node kind; the diff
  of `test/` changes names only; `role-context.mjs` loads the new module and still the old one at an older ref.

## Migration

None: tests only.

## Risk

- A mechanical rename across 145 files can catch a word that is no name of the test's project (Picture's node kind, a
  name from `src/`, `planTicketMigration`); AC-7 and the review read each remaining use, and the gate's full run
  proves nothing broke.
- The tool's fallback to `test/plant.ts` is kept for the refs before R-259; without it the stage's context size could
  not be measured against `a0.8.0`.

## Rollback

`git revert $(git log --format=%H --grep='^R-259:' adrian-rebuild --)`.

## Decisions

1. (2026-12-17, settled by `limen-rebuild-127` under D-183 and D-186; Adrian's to overturn) The names are
   `test/test-project.ts`, `testProject()` and `TestProject`: T-18 gives "project", and a bare `test/project.ts` would
   stand beside the folder `test/project/`, the tests of `src/project/`, and read as one of them.
2. (2026-12-17, settled by the night run of D-279 (run 2) under D-183 and D-054 (2) (b), an internal mechanism;
   Adrian's to overturn) The facts moved past the ticket: the rebuild's own `role-context.mjs` loads `test/plant.ts` by
   name, so Change 4 lets it load `test/test-project.ts` and fall back to `test/plant.ts` for the refs before R-259,
   with a test at `a0.8.0`. The other way, keeping the old file name for the tool, would leave the word T-18 removes;
   a tool that reads only the new name could no longer measure stage 9 against `a0.8.0`.
3. (2026-12-18, review round 1, FAIL; the findings to fix, for a fresh implementer; settled by the night run under
   D-183, Adrian's to overturn)
   (a) Finding 1, blocking: every comment line of the change longer than 120 columns, a tab counted as 2 (Biome's
   default `indentWidth`, `biome.jsonc` sets only `indentStyle` tab and `lineWidth` 120), is rewrapped within its
   paragraph so that no line of the change exceeds 120 columns; the words stay the same and in the same order, so a
   `git diff --word-diff` of the rewrap shows only moved line breaks. A line that was over 120 columns at `414f253d`
   and that the change does not touch stays as it is. `outcome.md` → Open point 1 goes.
   (b) Note 2: the `a0.8.0` run of `adrian-rebuild/tools/test-context-size.mjs` compares the report's rows with the
   roles of `a0.8.0`'s own templates (as the `a0.3.0` run does for its ref), not with `ROWS`, so it fails only when the
   fallback fails (T-29).
   (c) Note 3: the comment of `adrian-rebuild/tools/role-context.mjs` names the refs from R-127 to before R-259, not
   "to R-258".
   (d) The implementer's Open point 2: `adrian-rebuild/tools/gate-env.mjs:44`'s "Test plants" says test projects (the
   word for the fixture R-259 renames).
   (e) Note 4: every `file:line` that `outcome.md` cites is checked against the tree after the rewrap, the three of
   `test/cli/spawn.test.ts` first.
