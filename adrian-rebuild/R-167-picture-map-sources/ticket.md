<!-- PL: Ticket R-167 (etap 8, część Picture z podziału R-066, D-224 (5); decyzja D-252): gdy moduł Picture jest
włączony, każdy commit Limena, który zapisuje wygenerowaną tablicę, oraz `limen spec fix` przepisują w mapie źródła
(`sources:`) wskazujące przeniesiony folder ticketu, a `limen ticket check` i land odmawiają źródła, którego ticketu
już nie ma. Picture czyta tablicę w formie generowanej zamiast starej z emoji, a fragment instrukcji o ręcznej
poprawce źródeł znika. Bez joba modelu (D-252). Stan: napisany 10.12, gotowy na noc. -->

# R-167 Picture rewrites its map's sources from the generated board and refuses a vanished source

## Problem

- A-045 (gate 2): `limen spec fix`, run by land inside the closing commit, does "map `sources:` path rewrite (Picture
  on)". A-072: `limen ticket check`, the land gate, checks "with Picture on, the map `sources:` paths"; "fixed" and
  "passes land" are one check. D-252: no model job for Picture's residue; the residue of unknown `touches:` is the
  coordinator's edit of the ticket.
- Today a lane move (`src/spec/ticket-moves.ts`, land, `ticket done`, `ticket drop`) leaves every map source that
  cites the ticket's old folder. Land only warns, and only for the changed tickets of its branch:
  `src/picture/ticket-map.ts` lines 39-52, `warn <map>/<file>:<line>: source "<path>" does not exist at <branch>; fix:
  change it to <current>`. `limen ticket check` does not check the sources at all. The coordinator's manual tells it to
  fix them by hand (`templates/modules/picture/manual.md` line 3: "A lane move leaves map sources that cite the old
  path: run `grep -rln --include='*.md' 'FNNN-' <root>/.limen/picture` and fix each source in the map itself.").
- Picture reads the board with `readBoard` (`src/spec/board.ts` lines 196-224), which parses the older board's emoji
  marks; since R-066 the board is generated with no emoji and no status mark (T-23, T-14), so on a generated board
  every work item's `board` is null. `src/spec/board.ts` line 11: "`readBoard` is the Picture module's reader of the
  board's older format, its emoji marks, until R-167 reads the generated one."

## Change

1. **Rewrite.** A function of the Picture module, `rewriteSources(root)`, reached through the core's one seam
   (`src/spec/map-check.ts`, `MapCheck`, while the picture module is on and a map exists at `<root>/.limen/picture`):
   for every source of every map file that names a ticket's folder (`SOURCE_TICKET`, the ticket's number) whose path is
   not the folder that HEAD's ticket folders give that number, it replaces the old folder path with the current one,
   keeping the rest of the path (a file inside the folder). Each changed map file is written whole through a temporary
   file and `rename`; an unchanged file is not written. It returns one line per rewritten source,
   `map: <file>:<line>: <old> → <new>`. The map is a gitignored dataset, so no commit carries it.
2. **Where it runs.** After every commit `commitOnHead` makes that changes ticket folders (the lane moves of
   `ticket-moves.ts`, land's closing commit, `ticket commit`, the migrations) and in `limen spec fix`, which rewrites the
   sources even when the board already matches and says what it rewrote. Its lines join the command's output.
3. **Refusal.** `limen ticket check` and land check every source of the map that names a ticket's number, not only
   the changed tickets'. A source whose ticket exists at another folder is an error `map.source-moved`, `next: limen
   spec fix`. A source that names a number no ticket folder holds is an error `map.source-gone` naming the map file and
   line, with a fix "edit or remove the source in the map", `next` null (T-37: nothing Limen runs fixes it). Both
   replace today's warning; a project with Picture off reads no map, as today.
4. **Board read.** `readBoard` reads the generated board (`ticketLine`'s form `- <title> (FNNN)[ · <date>]` in the
   sections Now, Next, Proven and Dropped) and gives each ticket `{ section, line }`; `BoardEntry.state` goes, since the
   generated board holds no status mark. `PictureWork.board` keeps its place with that shape, and `MODEL_SCHEMA`
   becomes `architecture-map-model/5`. `src/spec/board.ts` line 11 says what is true after the change.
5. **Manual.** `templates/modules/picture/manual.md`: the sentence of item Problem 2 goes, and line 1 becomes
   `<!-- source: G1.4, A-048 -->`; nothing else of the file changes, and no sentence is added (T-09). The budget test of
   T-09 stays green.
6. **Docs.** `docs/` that name the warning, the manual fix of sources, `readBoard`'s emoji form or
   `architecture-map-model/4` say what is true after the change.
7. Tests first, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): a new
   `test/picture/ticket-map.test.ts` for Change 1 and 3; `test/spec/sections.test.ts` for Change 4; the land and
   `ticket check` tests for Change 2 and 3 in the files that test those commands.

## Out of scope

- A model job for unknown `touches:` (D-252, rejected).
- Picture's UI and its served data (`/activity.json`, `/events`): unchanged (G1.4).
- `limen ticket renumber`'s own rewrite of the map: a renumbered ticket's old sources are `map.source-gone` until the
  coordinator edits them.

## Acceptance

- AC-1: `node --test test/picture/ticket-map.test.ts` → exit 0.
- AC-2: `node --test test/spec/sections.test.ts test/picture/picture-model.test.ts` → exit 0.
- AC-3: `node --test test/cli/land-refusals.test.ts test/cli/ticket.test.ts` → exit 0.
- AC-4: `node --test test/templates.test.ts test/runtime/context-message.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/picture src/spec test/picture test/spec` → exit 0.
- AC-7: `git grep -n "removed by R-167" -- templates src docs` → exit 1.
- AC-8: `git grep -n "until R-167" -- src` → exit 1.
- AC-9 (judgment): a lane move with Picture on leaves no map source citing the moved ticket's old folder, and no
  source is rewritten to a path that HEAD lacks; with Picture off no command reads or writes `.limen/picture`.

## Migration

The map's files are rewritten in place by the first command that runs Change 1 after the deployment (the same rewrite
a lane move does), so a project needs no script; a project with Picture off is untouched. The model's schema changes
from `/4` to `/5` (`board.state` goes): the model is built on demand and stored nowhere, so no file migrates. Test on a
fixture: a map whose sources cite a ticket's old lane is rewritten by `limen spec fix`, and `ticket check` then passes.

## Risk

- A source that names a ticket's number for another reason (a path outside `spec/features/` that holds `F012-`) is
  rewritten wrongly: the rewrite takes only a source under a ticket lane folder of HEAD's tree whose folder name is
  the ticket's folder name at another lane.
- A crash between two map files leaves some rewritten, some not: every file is whole (Change 1), and the next command
  rewrites the rest.

## Rollback

`git revert $(git log --format=%H --grep='^R-167:' adrian-rebuild)`; a map rewritten after the deployment keeps its
current paths, which the older warning accepts.

## Decisions

Settled by `limen-rebuild-102` on 2026-12-10 under D-183, from the code at `c839674e`, each Adrian's to overturn:
1. No model job (D-252).
2. The rewrite runs where the board is written (`commitOnHead`) and in `spec fix`, so every path that moves a folder
   carries it (T-25: one place); A-045's "run by land inside the closing commit" is one of those paths.
3. The check covers every source naming a ticket, as A-072 says ("the map `sources:` paths"), not only the changed
   tickets'; a moved source refuses with `next: limen spec fix`, a vanished one with a null `next`.
4. Picture keeps a `board` field in its model, read from the generated board, rather than dropping it: G1.4 keeps the
   data model for Adrian's future UI, and the section is data the board alone states in that form.
5. The manual loses the sentence code now does, and gains none (T-09); no taste item remains, so the ticket runs
   `delegated` at night.

Review round 1 (`review.md`), findings to fix, settled by `limen-rebuild-103` on 2026-12-10 under D-183:
6. Note 1: the header comment of `src/spec/ticket-check.ts` is wrapped again at the file's width, its words kept.
7. Note 5: in `templates/modules/picture/manual.md` the word "only" goes from "land refuses only a changed ticket whose
   `touches:` names a place the map lacks", which land's refusal of a map source made false (D-121); no word is added
   (T-09), and Change 5's "nothing else of the file changes" yields to that one word. `outcome.md` → Deviations says
   so, its Open point on the sentence goes, and its Change 2 line says that land's close keeps a null `next` when the
   rewrite fails (review note 2, accepted).
