<!-- PL: Szkic wyniku R-164 (krok tablicy w `limen migrate`). Nowy moduł `src/spec/board-migration.ts` drukuje
w całości każdą sekcję starej tablicy prozy poza NOW i PROVEN, z commitem, który ją trzyma, i zapisuje tablicę
generowaną jednym commitem z trailerem `Limen-Command: migrate board`; `--dry-run` niczego nie zapisuje, drugi
przebieg nie ma nic do zrobienia, a niezacommitowana tablica zatrzymuje oba kroki przed pierwszym zapisem (Decyzja 5).
Odmowa przy niezacommitowanej edycji starej tablicy prozy każe ją zacommitować, by `limen migrate` ją wydrukował,
albo przywrócić (Decyzja 6, punkt otwarty 1). Stan: zamknięty — bramka 3112/3112, `fails-before` zaliczony,
recenzja rundy 1 PASS; decyzja nocna (6) do potwierdzenia Adriana. -->

# R-164 outcome (draft)

## What was done

- New module `src/spec/board-migration.ts`, the board step of `limen migrate` (Change 1–3):
  - `planBoardMigration(tickets)` reads, before the migration's first write, the board HEAD holds (the HEAD the
    tickets step's plan read), or the file in place where no commit holds it; it plans the board the run writes,
    generated from the tickets as the tickets step leaves them, and the refusal of an uncommitted board.
  - `migrateBoard(plan)` writes the generated board over an older board, or where none is, in one commit made by
    `commitOnHead`: subject `Board: generated, old prose printed by limen migrate`, trailer
    `Limen-Command: migrate board`, `by: "migrate"` for the hook on `main`. It checks again, right before, that HEAD
    holds the board as planned and that the checkout does not change it (`STATE_CHANGED` otherwise). Where no commit
    holds the board (a workspace without Git, or a repository with no commit yet) it writes the file in place, as
    `limen spec fix` does. When the tickets step's commit already carried a board where none was, it makes no commit.
  - `boardStepLines` prints, for an older board, each `##` section but NOW and PROVEN (case-insensitive), whole and
    unindented, the heading included and the blank lines at its end left out, under `old section <name>, as held by
    <sha12>:`; then `spec/build.md: generated (<n> lines); the old prose above stays in <sha12>`, or in a dry run
    `spec/build.md: would be generated (<n> lines)`. No board: `spec/build.md: generated (<n> lines)`, no section.
    Generated board: `spec/build.md: already generated`. In place: holder `spec/build.md in place` and
    `spec/build.md: generated in place (<n> lines); no commit holds the old prose above, so this output is its only
    copy`. A dry run with an uncommitted board: `spec/build.md: refused: <message>`, `next` null.
- `src/job/migration.ts`: the board step is planned right after the tickets step, before any write; a run throws the
  tickets refusal first, then the board's; the board commit comes after the tickets commit and before the hook on
  `main` and the job steps; its lines follow the tickets' lines; the dry run's `next` counts the board step.
- Decision (5): `src/spec/lanes.ts` gets `boardEditRefusal(root, again)`, the first half of `boardRefusal` (the
  uncommitted board, `TICKETS_UNCOMMITTED`), which `boardRefusal` now calls; `limen migrate` takes that half alone,
  since an older board is its board step's input. The migration refuses it before any write whenever it writes the
  board: by its board step, or by its tickets step when tickets change (that commit carries a generated board).
- `src/spec/board.ts`: `treeBoard(root, tree, changed?)` takes the new texts of files a commit still to come will hold,
  so the dry run counts the board the run writes after the tickets step.
- Decision (6), the answer to the first run's open point 1: `uncommittedBoard` (`src/spec/lanes.ts`) gives an
  uncommitted edit, staged or not, of a board HEAD holds without the generated header its own words:
  `spec/build.md has an uncommitted edit of the old board; commit it, so that limen migrate prints it with the commit
  that holds it, or restore it to drop the edit: git restore --source=HEAD --staged --worktree spec/build.md`, followed
  as before by `, then run <command>`, with `next` as before (R-066 Decision (6)). An edit of a generated board and a
  board HEAD lacks keep R-066's words. Every command that writes the board reaches it through `boardEditRefusal`, and
  the dry run of `limen migrate` prints it after `spec/build.md: refused: `.
- `src/registry.ts`: `migrate` declares `TICKETS_UNCOMMITTED`.
- Docs: `docs/commands.md` (Migrate a project: the board step's paragraph; the hook's line now follows the board's;
  The board: the board step replaces an older board, and the fix of an uncommitted edit of an older board is its
  commit, for `limen migrate`, or the restore that drops it), `docs/jobs.md` (the migration paragraph and its
  rollback), `docs/seat/README.md` (the coverage rule names `Limen-Command: migrate board`).
- Tests in `test/cli/migrate.test.ts` (Change 5): the fixture `OLD_BOARD` holds TRACK, NOW, NEXT, PARKED, DROPPED and
  PROVEN. Thirteen new tests and one changed one (the tickets step's older-board test now checks `HEAD~1` and the board
  step's commit after it). For Decision (6): the new test `TICKETS_UNCOMMITTED: limen migrate on an uncommitted edit of
  an older board says to commit it or restore it, …` (the words, the snapshot identical, and after a commit by hand the
  board step prints the edit under the commit that holds it), the dry run's refusal test expecting the new words, and
  in `test/spec/board-view.test.ts` `TICKETS_UNCOMMITTED: spec fix with an uncommitted edit of an older board says to
  commit it for limen migrate or restore it to drop it, names spec fix in next, …` (another writer, its `next`
  unchanged).
- Not changed: `src/project/coverage-rule.ts` (its `migrate` entry already covers a commit of `spec/build.md` alone;
  the test proves it), `plan.md` (Change 4 is the main session's).

## Proof

All from the repository root, at HEAD `1d107548` with the change in the working tree. After Decision (6), the whole
change:
- `node --test test/cli/migrate.test.ts test/project/coverage-rule.test.ts` (AC-1) → exit 0; tests 106, pass 106,
  fail 0.
- `node --test --test-concurrency=4 --test-timeout=180000 test/cli/migrate.test.ts test/project/coverage-rule.test.ts
  test/spec/board-view.test.ts test/registry.test.ts test/structure.test.ts test/references.test.ts` → exit 0; tests
  247, pass 247, fail 0.
- `node --test --test-concurrency=4 --test-timeout=180000 test/cli/ticket.test.ts test/project/lanes.test.ts
  test/spec/ticket-migration.test.ts test/references.test.ts test/structure.test.ts test/help.test.ts
  test/spec/acceptance.test.ts test/cli/land-refusals.test.ts test/cli/land.test.ts` → exit 0; tests 300, pass 300,
  fail 0.
- `npx tsc --noEmit` → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings .` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- The gate (`gate.mjs`) was not run here (D-161 (a)); the main session runs it.

The first run, before Decision (6) (its counts are without the two tests that Decision adds):
- `node --test test/cli/migrate.test.ts test/project/coverage-rule.test.ts` (AC-1) → exit 0; tests 105, pass 105,
  fail 0.
- `node --test --test-concurrency=4 --test-timeout=180000 test/cli/migrate.test.ts test/project/coverage-rule.test.ts
  test/registry.test.ts test/structure.test.ts test/references.test.ts` → tests 228, pass 228, fail 0.
- `node --test … test/spec/board-view.test.ts test/spec/ticket-migration.test.ts test/project/lanes.test.ts
  test/spec/imports.test.ts test/help.test.ts` (with the five above, before the last test split) → tests 241, pass 241.
- `node --test … test/cli/ticket.test.ts` → tests 68, pass 68.
- `node --test … test/cli/land-refusals.test.ts test/cli/land.test.ts test/cli/init.test.ts test/operation.test.ts
  test/project/main-guard.test.ts test/cli/old-names.test.ts` → tests 172, pass 172.
- `node --test … test/help.test.ts test/cli/show.test.ts test/cli/replay.test.ts test/job/finalize.test.ts
  test/spec/acceptance.test.ts` (the tests that read the docs) → tests 95, pass 95.
- `npx tsc --noEmit`, `node adrian-rebuild/tools/check.mjs` and both Biome runs → exit 0.
- A check of the dry-run count test: with the tickets step's texts left out of `treeBoard` (`new Map()` in place of
  `changed`), that test fails with `would be generated (27 lines)` against 28; with them it passes.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-164.fails` → exit 0, run again after
Decision (6): `fails-before: test/cli/migrate.test.ts, test/spec/board-view.test.ts fail at HEAD (exit 1)`; tests 90,
pass 75, fail 15. The 15 that fail at HEAD are the new and changed ones:
- `TICKETS_UNCOMMITTED: limen migrate on an uncommitted edit of an older board says to commit it or restore it, leaves the snapshot identical, and once it is committed prints the edit with that commit`
- `TICKETS_UNCOMMITTED: spec fix with an uncommitted edit of an older board says to commit it for limen migrate or restore it to drop it, names spec fix in next, and leaves the snapshot identical`
  (test/spec/board-view.test.ts; at HEAD the message holds R-066's words: `actual: [1, {…, next: 'limen spec fix'},
  false, …]` against `true`)
- `limen migrate: writes the generated board over an older board in one commit with the trailer Limen-Command: migrate board`
- `limen migrate prints each old section but NOW and PROVEN whole, with the commit that holds it, before the line of the generated board`
- `the commit of the board step of limen migrate is covered by its trailer under the coverage rule`
- `a second run after the board step makes no commit, prints no old section, and says the board is already generated`
- `--dry-run prints each old section the run would print and the lines of the board it would write, writes nothing, and names limen migrate`
- `--dry-run counts the lines of the board as the run writes it after the tickets step converts the tickets`
- `limen migrate commits the generated board in a project with no board, and prints no old section`
- `TICKETS_UNCOMMITTED: limen migrate refuses an uncommitted edit of an older board before it writes anything, names limen migrate, and leaves the snapshot identical`
- `TICKETS_UNCOMMITTED: limen migrate refuses an uncommitted edit of a generated board before its tickets step commits, and leaves the snapshot identical`
  (at HEAD: exit 4, `{"class":"environment","code":"CHECKOUT_BEHIND","next":null}` after the tickets commit, the case
  of R-066's review round 2, note 1)
- `--dry-run names an uncommitted edit of the board as refused, writes nothing, and names no next`
- `in a workspace without Git limen migrate prints each old section and writes the generated board in place`
- `in a workspace without Git a second run after the board step leaves the board and says it is already generated`
- `the tickets step of limen migrate commits the tickets and leaves an older board written by hand to the board step`

Decision (6) alone, test first: with the new branch of `uncommittedBoard` written but made unreachable (its condition
`&& Date.now() < 0`, removed after), `node --test --test-name-pattern="older board says to commit it|uncommitted edit
of the board as refused" test/cli/migrate.test.ts test/spec/board-view.test.ts` → tests 3, pass 0, fail 3, each on the
words: the migrate test `actual: [ 1, false, true, 0 ]` against `[1, true, true, 0]` (refused, R-066's words, snapshot
identical, the run after the commit exits 0); the dry run `'spec/build.md: refused: spec/build.md has an uncommitted
edit; restore it, since the board is generated: git restore --source=HEAD --staged --worktree spec/build.md, then run
limen migrate'` against the new words; the spec fix test `false` against `true`. With the branch → tests 3, pass 3.

The main session's runs (AC-2, AC-3) on the final tree: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-164.fails` → exit 0, `test/cli/migrate.test.ts` and `test/spec/board-view.test.ts` at
`HEAD` `1d107548`, 90 tests, 75 pass, 15 fail (the new and changed tests); `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-164.gate` → exit 0, 3112 of 3112 tests in 829 s, and 745 of 745 of
`adrian-rebuild/tools` (D-213).

## Deviations from the ticket

- Change 1's "In a workspace without Git the step writes in place" also covers a Git repository with no commit, as
  `generateBoard` and `limen spec fix` treat one; the ticket names no words for the in-place case, so the holder is
  `spec/build.md in place` and the board's line says the printout is the only copy (Decision (2): the words are the
  session's).
- Decision (5) goes through `boardEditRefusal`, the first half of `boardRefusal` split out of it unchanged, since the
  whole of `boardRefusal` would refuse the older board the step converts (`BOARD_NOT_GENERATED`).
- The migration refuses an uncommitted board only while it writes the board (the board step, or the tickets step with
  tickets to change), so a second run with a generated board and an unrelated board edit still has nothing to do.
- Docs (`docs/commands.md`, `docs/jobs.md`, `docs/seat/README.md`) describe the step; `## Change` names no docs.
- Decision (6) quotes the refusal's words without the `, then run <command>` that ends every board refusal of
  TICKETS_UNCOMMITTED; the words are `uncommittedBoard`'s, and `boardEditRefusal` still adds that end, so the message
  is the quote followed by `, then run limen migrate` (or the writer's own command), as for the other two states.

## Unmeasured

None: no change here depends on a `plan.md` → `## Measurement` metric. The printout on the two real projects is read
at `## Deployment` 6.4.

## Open points

1. Answered by Decision (6) (a night default, for Adrian to confirm): option (b), done in this run (see What was done).
   The first run asked: the refusal's words for an uncommitted edit of an older board were R-066's, the same for every
   writer, "restore it, since the board is generated: git restore …", which discards prose a person wrote that no
   commit holds. One fact for the morning confirmation, observed in the code and not tested here: the "commit it" the
   words name is a commit by hand. The hook on `main` refuses it from a Limen session, the coordinator's or a job's, and
   lets a person's shell make it (`src/project/main-guard.ts:1-4`, D-224 (1)); and no rule of the coverage rule covers
   it, so the owner channel publishes `main` only up to the commit before it (`src/project/coverage-rule.ts:1-11`,
   T-22's recovery: `hold`).
2. Text before the first `##` heading of an older board, and text after a later `#` heading, is in no `##` section, so
   the step does not print it (Change 1 says "each `##` section"); it stays in `<sha12>`. The real boards seen
   (`rebuild-base:spec/build.md`) hold only `# Build` there.
3. `adrian-rebuild/tools/seat-check.mjs` block 5.1 reads `limen migrate --dry-run` and flags each line that starts with
   `differs from ` or `owner files: not compared`; a printed line of old prose that starts with those words would read
   as such a line. The tool was not changed.
4. The registry summary of `migrate` ("move older job records and tickets to the current formats") does not name the
   board; it was left, since a change reaches the help's golden test and `docs/commands.md`'s generated part.
5. `src/project/coverage-rule.ts`'s comment on the `migrate` entry names only the tickets step; the rule already covers
   the board step's commit, and the file was not changed (seat-check imports it).
6. Review round 1's note 1: the printout reaches the output only when the whole `limen migrate` run succeeds; a
   failure after the board's commit prints no section, and a rerun says `already generated`. `## Deployment` 6.4 gives
   the command that reads the old board from the commit's parent; printing each section before the commit is for the
   next change of the step.
7. Review round 1's note 3 and T-29 answer: no race test of the board step's own `STATE_CHANGED` (T-38), and one test
   checks the refusal's words and the later print together; both for the next change of the step.
