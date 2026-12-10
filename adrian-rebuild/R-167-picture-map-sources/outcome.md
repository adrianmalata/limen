<!-- PL: Wynik (szkic) ticketu R-167: przy włączonym module Picture każdy commit Limena, który zmienia plik ticketu
(start, drop, commit, renumber, zamknięcie przez land i `ticket done`, migracja ticketów), oraz `limen spec fix`
przepisują źródła mapy wskazujące stary folder ticketu na folder z HEAD i wypisują linię `map: …` dla każdego. `limen
ticket check` i land odmawiają źródła w folderze, który HEAD trzyma gdzie indziej (MAP_SOURCE_MOVED, `next` `limen spec
fix`) albo nigdzie (MAP_SOURCE_GONE, `next` null). Picture czyta tablicę generowaną (sekcja i linia, bez znaku stanu),
schemat modelu to `/5`, a zdanie instrukcji o ręcznej poprawce źródeł znika (z innego zdania znika słowo „only”, które
odmowa źródeł mapy przez land uczyniła fałszywym). Odstępstwo: przepisanie dostaje funkcję od wywołującego
(`HeadCommit.mapSources`), bo koniec joba importuje `lanes.ts` i nie może dosięgnąć szwu Picture (D3). Stan:
zamknięty 10.12 po dwóch rundach recenzji (PASS, PASS); bramka zielona, 15 testów pada na HEAD. -->

# R-167 outcome

## What was done

- Change 1, `src/picture/ticket-map.ts`: `rewriteSources(root)` and `sourceProblems(root)` share one reading,
  `mapFindings`: the map files that `readDataset` reads, each source with its line (`fileSources`, below), and HEAD's
  tree below `spec/features/` (`treeFiles`), its paths and its ticket folders by name in the lanes' order. A source
  names a ticket's folder when it lies in a lane folder, `spec/features/<lane>/[<month>/]FNNN-slug` (found with the
  core's `ticketFolderOf`, so one definition of a lane folder), whatever path follows. Such a source is `current` at a
  folder HEAD holds; `moved` when HEAD holds a folder of the same name in another lane and the rewritten path (that
  folder plus the rest of the source) too; else `gone`. A moved source whose line does not hold its path as written
  (a double-quoted path with escapes) is `gone`, with a reason that says so. `rewriteSources` replaces each moved
  source on its line (the first occurrence between blanks, quotes, brackets or commas), writes each changed file whole
  with `atomicWrite` (temporary file and `rename`), writes no unchanged file, and returns `map: <file>:<line>: <old> →
  <new>` with `<file>` as `.limen/picture/<path in the map>`. `sourceProblems` gives `{ code, line }` with the line
  `error <file>:<line>: map.source-moved: "<source>"; <name> is at <folder>; fix: limen spec fix` or `error
  <file>:<line>: map.source-gone: "<source>"; <why>; fix: edit or remove the source in the map`. The old warning of
  `mapPlaces` goes, and `mapPlaces(root)` takes the root alone. `src/picture/picture-model.ts`: `readSources` is built
  on `sourceItems`, which keeps each item's index, and the new `fileSources(text)` gives each source with its line
  (`lines["sources.<i>"]`, else the key's line), so the model and the rewrite read one set of sources.
- The seam, `src/spec/map-check.ts`: `MapCheck` gains `rewriteSources` and `sourceProblems`, and `SourceProblem` and
  `MAP_FOLDER` are defined there; `rewriteMapSources(root)` and `mapSourceProblems(root)` call them through
  `pictureMapCheck`, after `sourcesCheck`: no map folder, or a root with no Git or no commit, gives nothing before the
  limits file is read for the module's switch.
- Change 2, where it runs: `commitOnHead` (`src/spec/lanes.ts`) returns `HeadCommitted`, the step with `rewritten`;
  after the commit and the checkout's catch-up, `mapAfter` runs the rewrite when the commit changed a ticket's file
  (`ticketFileLane`). A failure there keeps its class and code, says first that the commit is on the branch, and has
  `limen spec fix` in `next`; land's close is the exception: its `closeFailure` wraps that failure in the message that
  the land stopped before it recorded its closing commit, with a null `next`, as for any failure after that commit
  (review note 2, accepted; Open points). The rewrite itself comes from the caller through the required field
  `HeadCommit.mapSources` (Deviation 1): the lane moves (`moveWords` in `src/spec/ticket-moves.ts`, through
  `MoveWords`), `ticket commit`, `ticket renumber`, the close of land and `ticket done` (through
  `CloseRequest.mapSources`) and the tickets migration pass `rewriteMapSources`; a review's filing, land's board commit
  after a merge that closes nothing, the board migration and `spec fix`'s board commit pass null, since each changes
  no ticket's file. `limen spec fix` (`src/spec/spec-fix.ts`) runs `rewriteMapSources` in its apply under the
  ticket-lanes lock after its board step, whatever the board, and prints each line after its board line. Each command
  prints the lines: `ticket start`/`drop` (`movedResult`), `ticket commit`, `ticket renumber`, `ticket done`, land
  (`land: map: …`), a worker's spawn that starts its ticket (through the plan's `out`), the seat sweep's escalation
  step that drops a ticket (`drop of FNNN: map: …`), `decide --answers` (after its opened line) and `limen migrate`'s
  tickets lines.
- Change 3, refusal: `checkMapSources(root)` in `src/spec/ticket-check.ts` refuses with each problem's line after one
  head line: `MAP_SOURCE_GONE` (`next` null) while any source is gone, else `MAP_SOURCE_MOVED` (`next` `limen spec
  fix`). `limen ticket check` runs it after the board check, and land's validate after its board check, held for the
  re-check under the lock. It checks every source that names a ticket's folder, not only a changed ticket's. Both
  codes are declared for `land` and `ticket check` in `src/registry.ts`.
- Change 4, `src/spec/board.ts`: `readBoard` reads the generated board's ticket lines, `- <title> (FNNN)[ · <date>]`,
  in Now, Next, Proven and Dropped, the number being the last one in parentheses, and gives `{ section, line }`;
  `BoardEntry.state` is gone. `MODEL_SCHEMA` is `architecture-map-model/5`, its comment saying why. Line 11's sentence
  says `readBoard` reads the generated board.
- Change 5, `templates/modules/picture/manual.md`: line 1 is `<!-- source: G1.4, A-048 -->`; the sentence of Problem 2
  is gone; the word "only" is gone from "land refuses only a changed ticket whose `touches:` names a place the map
  lacks" (Decision 7, Deviation 6); nothing else changed and no sentence or word was added.
- Change 6, docs: `templates/picture/CONTRACT.md` names `architecture-map-model/5`, and its sentence "The map itself
  does not gate land" says how the map's ticket sources now gate it (Deviation 3). `docs/picture.md` gains a **Ticket
  sources** item; `docs/commands.md` names `MAP_SOURCE_MOVED` and `MAP_SOURCE_GONE` among land's refusals and in the
  board's paragraph, and says what `spec fix` rewrites and prints. No file of `docs/` named the warning, the manual fix,
  `readBoard`'s emoji form or `/4`.
- Change 7, tests:
  - `test/picture/ticket-map.test.ts` (new, 7 tests): the rewrite of a block-list item, an item with a comment after
    it, an inline list and a quoted single value, keeping the path inside the folder; nothing rewritten, and the file
    neither written nor renamed (same inode and mtime), for a path outside the lanes, a folder no lane holds, a file the
    moved folder lacks and a current folder; nothing without a map; `map.source-moved`; `map.source-gone` for both
    kinds; nothing for current folders or a path elsewhere holding a ticket's number; a moved source its line does not
    hold as written is gone and stays.
  - `test/spec/sections.test.ts`: the emoji test is replaced by one of the generated board (`boardText`), four lanes,
    a four-digit number and a title with parentheses.
  - `test/picture/picture-model.test.ts`: the schema test says `/5`; the golden `dataset-model.json` and the
    `map-dataset.ts` board entry lose `state`, and the golden test's name says so.
  - `test/cli/ticket.test.ts` (5 tests): `ticket start` rewrites two sources and names each; `MAP_SOURCE_MOVED` and
    `MAP_SOURCE_GONE` of `ticket check` with the snapshot unchanged; the migration test on a fixture (`limen spec fix`
    rewrites a source at the old lane though the board matches, then `ticket check` passes); with the module off, a
    start leaves the map as it was and `ticket check` refuses nothing for it.
  - `test/cli/land-refusals.test.ts` (2 tests): `MAP_SOURCE_MOVED` and `MAP_SOURCE_GONE` of land, before its merge,
    the snapshot unchanged.
  - `test/cli/land.test.ts` (1 test): land's closing commit rewrites the source at the active folder to the done
    folder and prints `land: map: …`.
  - `test/plant.ts`: `SEAM`, `seamText` and `writeSeam`, a map place whose sources a test writes.
  - `test/project/lanes.test.ts`: its in-process close passes a rewrite that does nothing (no published copy in the
    test's process to read the module's switch from) and expects `rewritten: []`.
  - `test/help.test.ts`: `spec fix`'s help line (Deviation 2).

## Proof

Each command was run from the repository root.

- Before the change (tests written, source unchanged):
  - `node --test test/picture/ticket-map.test.ts test/spec/sections.test.ts test/picture/picture-model.test.ts` →
    exit 1: tests 14, pass 11, fail 3 (the first six ticket-map tests; the seventh came later):
    ```
    SyntaxError: The requested module '../../src/picture/ticket-map.ts' does not provide an export named 'rewriteSources'
    ✖ test/picture/ticket-map.test.ts
    ✖ the model's schema is architecture-map-model/5, the shape whose board entries hold no status mark
      + 'architecture-map-model/4'
      - 'architecture-map-model/5'
    ✖ the board reader takes each ticket's line of the generated board with its section, and no milestone line
      + []
      - [ [ 'f1234', { line: 12, section: 'Now' } ], [ 'f007', { line: 16, section: 'Next' } ], … ]
    ```
  - `node --test --test-name-pattern "MAP_SOURCE|map source" test/cli/ticket.test.ts test/cli/land-refusals.test.ts
    test/cli/land.test.ts` → exit 1: tests 8, pass 1, fail 7. Each refusal test got `{ class: 'ok', code: null, next:
    null }` and a changed snapshot (the land merged and closed) in place of the refusal; the rewrite tests found the
    map as written. The one that passed is the module-off test, which guards behaviour that stays.
- After the change, on the final code:
  - AC-1: `node --test test/picture/ticket-map.test.ts` → exit 0: tests 7, pass 7, fail 0.
  - AC-2: `node --test test/spec/sections.test.ts test/picture/picture-model.test.ts` → exit 0: tests 13, pass 13.
  - AC-3: `node --test test/cli/land-refusals.test.ts test/cli/ticket.test.ts` → exit 0: tests 150, pass 150.
  - AC-4: `node --test test/templates.test.ts test/runtime/context-message.test.ts` → exit 0: tests 71, pass 71.
  - AC-5: `npx tsc --noEmit` → exit 0, no output.
  - AC-6: `npx biome check --error-on-warnings src/picture src/spec test/picture test/spec` → exit 0 (43 files).
  - AC-7: `git grep -n "removed by R-167" -- templates src docs` → exit 1, no line.
  - AC-8: `git grep -n "until R-167" -- src` → exit 1, no line.
  - Other tests of the changed modules (D-161 (a)): `node --test test/job/filing.test.ts test/job/landing.test.ts
    test/job/spawning.test.ts test/operation.test.ts test/project/owner-view.test.ts test/runtime/reap.test.ts
    test/hook/communication.test.ts test/spec/board-view.test.ts test/spec/ticket-migration.test.ts
    test/project/lanes.test.ts test/help.test.ts test/registry.test.ts test/structure.test.ts test/references.test.ts
    test/boundary.test.ts test/spec/*.test.ts test/picture/*.test.ts test/runtime/escalation-step.test.ts` → exit 0:
    tests 580, pass 580. `node --test test/cli/land.test.ts test/cli/decide.test.ts test/cli/migrate.test.ts
    test/cli/spawn.test.ts test/cli/board.test.ts test/cli/picture.test.ts test/cli/stats.test.ts
    test/cli/status.test.ts test/s1-spawn.test.ts` → exit 0: tests 417, pass 417.
  - `npx biome check --error-on-warnings src test` → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors"); `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0. The full gate was not run here (D-161 (a)); the main session runs it.
- Fix round after review round 1 (Decisions 6 and 7; no change of mechanism, so no test that fails before): the header
  comment of `src/spec/ticket-check.ts` is wrapped again greedily at 120 columns, its words checked equal before and
  after by a script, its widest line 120; the manual loses the word "only". Then:
  - AC-4: `node --test test/templates.test.ts test/runtime/context-message.test.ts` → exit 0: tests 71, pass 71.
  - AC-5: `npx tsc --noEmit` → exit 0, no output.
  - AC-6: `npx biome check --error-on-warnings src/picture src/spec test/picture test/spec templates/modules/picture` →
    exit 0 (43 files).
  - The comment and structure scans: `node --test test/references.test.ts test/structure.test.ts` → exit 0: tests 88,
    pass 88.
  - `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors"); `npx biome check --error-on-warnings adrian-rebuild`
    → exit 0. The full gate was not run here (D-161 (a)).
- The first structure run after Change 2 failed "a job's end reaches the Picture seam of the ticket checks through none
  of its imports" (`actual: [ true, true ], expected: [ true, false ]`), with `lanes.ts` importing the seam; that is
  Deviation 1, and the test passes with it.

## Fails before

The main session's own run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-167.fails` → exit 0. It ran the eight changed and new test files at HEAD: 235 tests, 220
pass, 15 fail:

- `test/cli/land-refusals.test.ts`: `MAP_SOURCE_MOVED: land while a map source names a ticket's old folder exits 1
  before its merge, …` and `MAP_SOURCE_GONE: land while a map source names a ticket folder no lane holds exits 1
  before its merge, …`;
- `test/cli/land.test.ts`: `land's closing commit rewrites the map source of the ticket's active folder to its done
  folder, and land names it`;
- `test/cli/ticket.test.ts`: `ticket start rewrites each map source at the ticket's planned folder to its active
  folder, …`, `MAP_SOURCE_MOVED: ticket check while a map source names a ticket's old folder exits 1, …`,
  `MAP_SOURCE_GONE: ticket check while a map source names a ticket folder no lane holds exits 1, …` and `limen spec
  fix: rewrites a map source at a ticket's old lane though the board matches, says so, and ticket check then passes`;
- `test/help.test.ts`: the four `T-19: limen --help …` tests, whose generated help holds `spec fix`'s new line
  (Deviation 2);
- `test/picture/picture-model.test.ts`: `the model's schema is architecture-map-model/5, the shape whose board entries
  hold no status mark`;
- `test/picture/ticket-map.test.ts`: the file, at its import of `rewriteSources`;
- `test/project/lanes.test.ts`: `a close commits on HEAD alone the moved ticket with its landed date and outcome.md
  and the board its tree generates, and keeps another session's edit`, which expects the close's `rewritten: []`;
- `test/spec/sections.test.ts`: `the board reader takes each ticket's line of the generated board with its section,
  and no milestone line`.

The module-off test of `test/cli/ticket.test.ts` passes at HEAD, as a guard of kept behaviour must (review round 1,
note 7).

## Deviations from the ticket

1. Change 2 and Decision 2 put the rewrite in `commitOnHead`. It runs there, after the commit, but `src/spec/lanes.ts`
   does not import the seam: a job's end imports `lanes.ts` (`src/job/finalize.ts` → `src/job/filing.ts` and
   `src/integrations/herdr.ts` → `src/spec/lanes.ts`), and `test/structure.test.ts` ("a job's end reaches the Picture
   seam of the ticket checks through none of its imports", gate 2 §7 D3) fails when it reaches `map-check.ts`. So the
   rewrite is the required field `HeadCommit.mapSources`, which every caller sets: `rewriteMapSources` for each commit
   that moves or commits a ticket's folder, null with a reason for the four that change no ticket's file. The type
   makes a new caller choose; nothing finds a caller that passes null for a ticket move.
2. `limen spec fix`'s help summary was "…; nothing when it matches", which is no longer true with the module on: it is
   now "commit spec/build.md from the ticket folders and rewrite the map's moved sources" (`src/registry.ts`,
   `docs/commands.md`'s generated section, `test/help.test.ts`). The ticket names no help line.
3. `templates/picture/CONTRACT.md` said "The map itself does not gate land", which Change 3 makes false; it now says
   the map gates land only through a source in a ticket's folder that HEAD holds elsewhere or nowhere. The ticket's
   Change 6 names `docs/` only.
4. Change 3 says a source whose ticket exists at another folder is `map.source-moved`. Here `moved` needs the same
   folder name and the rewritten path at HEAD (the Risk's limit on the rewrite), and anything else that names a ticket
   folder HEAD lacks is `map.source-gone`, so `next: limen spec fix` never names a fix that leaves the source as it is
   (A-072: "fixed" and "passes land" are one check). A source whose number HEAD holds under another name (a
   renumbered ticket's number taken again) is gone, not moved.
5. Only sources in a lane's ticket folder are read; a path elsewhere that holds `FNNN-` (Risk's example) is neither
   rewritten nor checked, where today's warning read any path with `/FNNN-`.
6. Change 5 says that nothing else of `templates/modules/picture/manual.md` changes. Review round 1 (note 5, Decision
   7, D-121) found its "land refuses only a changed ticket whose `touches:` names a place the map lacks" false, since
   land now refuses a map source too; the word "only" goes, and no word is added (T-09).

## Open points

- A rewrite that fails after a close (for example a project with a map folder but no published copy, whose module
  switch cannot be read) leaves `ticket done`'s markers for its run again, while its `next` is `limen spec fix`. In
  land's close the same failure has a null `next` (`closeFailure`), and a land run again records the closing commit
  without rewriting; the map is not stale unseen, since the next land or `limen ticket check` refuses
  `MAP_SOURCE_MOVED` with `next: limen spec fix` (Change 3), and one `next` cannot name both the land's run again and
  the rewrite (review note 2, accepted).
- No change here is measured on the seat; `plan.md` → `## Measurement` has no row for R-167.
