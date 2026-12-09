<!-- PL: Ticket R-195 (D-247 (1), problem (4) wdrożenia a0.7.0): raport `limen migrate` drukuje dwie linie na każdy
stary job (około 340 w synchronizerze i ledgerze), które przy każdym wdrożeniu są takie same. Po wyborach Adriana
1a 2a 3a 4a raport pokazuje to, co zmienia albo czego nie może zmienić, a na co właściciel może zareagować, po jednej
linii na krok, a resztę liczy. Stan: zrobiony (tryb pair z odpowiedziami na arkusz wariantów, implementował
rebuild-implementer, D-054 (3); recenzja PASS w rundzie 1). -->

# R-195 `limen migrate` reports what it changes or cannot change, and one line per step

## Problem

D-247 (1), quoted from `plan.md`: "none of the problems blocks Limen on the seat, so no PATCH a0.7.1: the five that
need a change of the release are stage 8's first tickets, added before it starts, R-192–R-196". The problem, as
`state-log.md` records it (the entry of `limen-rebuild-98`, problem (4)): "`limen migrate`'s report prints two lines
for every old job (about 340 in synchronizer and ledger)".

Facts at the commit before this ticket (`src/job/migration.ts`):
1. `reportLines` prints `stepLine` for every folder step, so each folder that is already a record gives `job <id>:
   already a record`; the last line is `nothing to do: every job folder holds a record` when no folder changes and no
   marker is written, else `<m> migrated, <v> moved to .limen/unmigrated, <f> finished, <c> already records`.
2. `markerLines` prints, for every finished record without a marker that the marker step cannot mark, `job <id>: left
   without a marker: <why>` (`leftWithout`): either `no closing commit of land names it, and no limen/abandon/<id>
   with its worktree gone`, or, when an abandon branch exists but lacks the tip of the job's branch (`unsaved`), `no
   closing commit of land names it, and <branch> at <commit> does not hold <tip>, the tip of its branch <own>`; then
   `markers: <l> landed and <a> abandoned written|would be written; <n> finished job(s) left without one`.
   a0.4.0's dry run left 62 jobs (synchronizer) and 86 (ledger) without a marker, each for the first reason
   (`state-log.md`, a0.4.0's step 0.4); `docs/jobs.md` → The job archive: "A finished job without a marker, such as a
   review, a continued parent, a group member or a job with no commit, stays in `.limen/jobs/`".
3. `moduleLines` prints `module <name>: <use>` for each of the six modules (`in use (<evidence>)`, `not in use` or
   `unknown (<n> damaged record(s))`), the line `job archive: <n> damaged record(s) not read` when there are any, and
   always `modules: the owner switches each on in <limits file> ("modules": {"<name>": true}) through the owner
   channel's land-owner`.
4. The tickets, board and hook steps print one line each when they change nothing: `tickets: nothing to change`,
   `spec/build.md: already generated`, `hook on main: <path> is current`.
5. Nothing outside `src/job/migration.ts` and `test/cli/migrate.test.ts` reads these lines (`git grep -n 'already a
   record\|left without\|not in use' -- seat adrian-rebuild/tools docs/setup.md docs/seat src/commands` finds none);
   `docs/jobs.md` → The job record describes them, and `docs/commands.md` → Migrate a project points there.

Rules: T-01 (an unknown module is never "not in use"), T-16, T-18, z. 13.

## Change

1. `reportLines`: no line for a folder step of kind `current`. The last line with nothing to do becomes `nothing to do:
   every job folder holds a record (<c>)`, `<c>` the count of folders already records; the other last line stays as
   it is (it counts them already).
2. `markerLines`: the line `job <id>: left without a marker: <why>` only for a step whose `unsaved` is set (an abandon
   branch that lacks the tip of the job's branch); a step left without a marker for the first reason of fact 2 gets no
   line of its own. The `markers:` line, when at least one finished job is left without one, ends with `, none with an
   abandon branch that lacks its tip` when no such step has `unsaved`, else `, <u> of them with an abandon branch that
   lacks its tip, named above`; with none left without one it is as today. The lines of the markers written, or that
   would be, stay.
3. `moduleLines`: a line `module <name>: <use>` only for a module whose use is `in use (…)` or `unknown (…)`; when no
   module has such a line, the one line `modules: none in use`. The line of the limits file and `land-owner` only when
   at least one module line is printed. The `job archive: …` line stays as it is.
4. The tickets, board and hook steps' lines of fact 4 stay as they are (Decision 4).
5. The comments of `src/job/migration.ts` that describe the report (the file's header, "a job it cannot establish
   keeps no marker and is named"; the doc comments of `reportLines`, `markerLines` and `moduleLines`) say what it
   names and what it counts.
6. `docs/jobs.md` → the migration's paragraph (the one that begins "A project whose job folders an older Limen
   wrote"): the report names each module in use, or unknown, with its evidence, else says `modules: none in use`, and
   names where the owner switches one on only with such a line; it lists every folder it migrates, moves or finishes,
   and counts the folders already records in its last line; it names each job it marks, and each finished job left
   without a marker whose abandon branch lacks the tip of the job's branch, and counts the others in the `markers:`
   line.
7. Tests in `test/cli/migrate.test.ts`, written first and failing before the change: a run over folders that all hold
   records prints no `already a record` line and ends `nothing to do: every job folder holds a record (<c>)`; a
   finished job with no closing commit and no abandon branch gets no line and is counted in the `markers:` line with
   `none with an abandon branch that lacks its tip`; a job whose abandon branch lacks its tip keeps its line and the
   count names `1 of them with an abandon branch that lacks its tip, named above`; a project with no module in use
   prints `modules: none in use` and neither a `not in use` line nor the limits file's line; a module in use prints its
   line and the limits file's line and no `not in use` line; damaged archived records print the `unknown` lines and the
   limits file's line. The existing tests that expect the old lines change to the new ones, without weakening what
   they check.

## Out of scope

- A flag that prints the full list (YAGNI: the folders are in `.limen/jobs/`, `limen status` lists the jobs).
- The tickets, board and hook steps' lines, the owner-file, setting, acceptance and outcome lines, which print only
  what differs or refuses already.
- Any change of what the migration writes.

## Acceptance

- AC-1: `node --test test/cli/migrate.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings src/job/migration.ts test/cli/migrate.test.ts` → exit 0.
- AC-4: `git grep -n "modules: none in use" -- src/job/migration.ts docs/jobs.md` → exit 0.
- AC-5 (judgment): the report names each thing the run changes or would change, each thing it cannot change that the
  owner can act on (a refusal, a line it cannot convert, a module in use or unknown, a job whose abandon branch lacks
  its tip), one line per step, and counts the rest; no module that only a job record could show reads `not in use`
  while archived records are damaged (T-01).

## Migration

None: the report's text changes, no file on disk and no command form; nothing but this module's tests reads it (fact
5).

## Risk

- A deployment step that reads the old lines: the runbooks of a0.8.0 and later are written from this release; the
  steps of earlier stages are history.
- A job left without a marker for the first reason is no longer named; it stays in `.limen/jobs/`, where `limen
  status --all` lists it, as before.

## Rollback

`git revert $(git log --format=%H --grep='^R-195:' adrian-rebuild)`.

## Decisions

- 2026-12-09 Adrian's answers to the variants sheet (D-054 (3)), which `limen-rebuild-100` sent with a push about
  18:35; Adrian, about 18:45: "przyjmuję rekomendacje", so 1a 2a 3a 4a, numbered below.

1. 1a: no line per job folder already a record; the last line carries the count, `nothing to do: every job folder
   holds a record (<n>)`. Rejected 1b, a line per folder as before.
2. 2a: a line per finished job left without a marker only where an abandon branch lacks the job's tip (work that may
   not be saved); the others in the `markers:` line, `…; 62 finished jobs left without one, none with an abandon
   branch that lacks its tip`. Rejected 2b, a line per job as before, and 2c, all ids on one line.
3. 3a: a line only per module in use or unknown; with none, `modules: none in use`; the hint of the limits file and
   `land-owner` only with such a line. Rejected 3b, the six lines and the hint as before.
4. 4a: the one line of each step that changes nothing stays (`tickets: nothing to change`, `spec/build.md: already
   generated`, `hook on main: <path> is current`), so the owner sees that each step ran and that the guard on `main`
   is current; the ticket's title says "and one line per step". Rejected 4b, no line for such a step.
