<!-- PL: Wynik R-182 (T-07, A-044, A-051; D-238 (3), D-242 (2), D-224 (2)), szkic implementera nocy 7/8.12. Zadanie
joba ticketu buduje kod ze stałego szablonu: `## Ticket` (ścieżka), `## Outcome`, `## Scope`, `## Out of scope` z
opublikowanej kopii (tej, z której idą kryteria), `## Criteria` workera z rekordu ze zdaniem A-044 (dla ticketu survey
"The coordinator reads the notes."), potem `## Seam` (`--seam`, sprawdzany w commicie bazowym, inaczej NO_SEAM, exit 1)
i lead koordynatora; recenzent zamiast `## Criteria` dostaje blok R-064. Sekcja "Tasks" podręcznika wychodzi, budżet
koordynatora spada do 8156, a dwie uwagi recenzji R-181 są poprawione. Stan: zamknięty w nocy 7/8.12 (bramka
3472/3472, recenzja PASS w rundzie 1, poprawka `docs/jobs.md` przez sesję główną). -->

# R-182 outcome: Limen builds a job's task from its ticket

Drafted by the implementer on 2026-12-08, in the night run (D-161 (a)): the tests of the ticket's scope and of the files
whose expectations the change touches, `npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-7), the
`fails-before.mjs` run (AC-6) and the review are the main session's, whose runs and decisions closed it. `ticket.md` →
Decisions (1)–(4) are followed as
written; the points that needed an engineering choice are under Deviations.

## Done

1. **The template (Change 2, D-242 (2), Decisions (1), (2)).** `src/job/spawning.ts`: `ticketTask` builds the task of a
   worker or a reviewer of a ticket's number, each heading literal, in T-07's order: `## Ticket` (the path the record
   names), `## Outcome`, `## Scope`, `## Out of scope` (each that section of the ticket's text, verbatim, blank lines
   around it left out, through `sectionNamed`), then for a worker `## Criteria`: the record's criteria, one
   `- <criterionLine>` each (T-25 (1)), a blank line, and A-044's sentence for the kinds present, "Limen will run the
   Checks." and "The reviewer will judge the Judgments.", or for a survey ticket "The coordinator reads the notes." in
   the reviewer's place (D-224 (2)). A section the ticket lacks or leaves empty has no heading. A reviewer's task has no
   `## Criteria`; R-064 Decision 9's block follows as before (Decision (1)). The text is the one the criteria come from:
   `copiedCriteria` now returns it (`CopiedTicket.text`), and a review reads it with its title through `ticketInCopy`
   (`src/job/criteria.ts`, which `copiedTitle` now calls). `spawnTask` reads the criteria first, then builds the task;
   a task a caller gives (a module role, a group's member, GitHub) is unchanged.
2. **`--seam` (Change 2, Decision (3)).** `src/registry.ts`, the `spawn` entry: `--seam <path>`, one value ("the file
   or folder the job starts at, which its base commit must hold"); `refuses` gains `NO_SEAM`. `seamSection` checks the
   path at the spawn's base commit in the job's repository (`commitHasPath`, new in `src/project/git.ts`: a file, a
   folder or a submodule) in validate, before any write; a path the commit lacks, or an empty one, refuses with
   `NO_SEAM` (exit 1), naming the path, the commit and the repository, `next` null. The section `## Seam` + the path
   stands after the task and before the lead (`jobTaskBody`). A second `--seam` is the shared parser's `BAD_ARGUMENT`
   (exit 2). `src/commands/spawn.ts` passes it.
3. **R-181's review notes (Change 2 and 3, Decision (4)).** `SpawnRequest.role` is gone, and `askedSubject` gives an
   in-process caller no role (its job's is its group's, else a reviewer's or a worker's, as `validateSpawn` already
   chose). `templates/modules/group/manual.md:2` names `limen spawn coordinator`; `templates/spec/workspace.md:3` names
   `limen spawn worker FNNN --repo <directory>`.
4. **The survey's criteria (T-25 (2)).** `surveyCriteria` moved from `src/spec/ticket-folders.ts` to
   `src/spec/acceptance.ts`, the module of the criteria, since a second module reads them now; `isSurvey(code,
   criteria)` says whether criteria hold both lines `limen ticket new --survey` writes for that number.
5. **The manual (Change 3, T-09).** `templates/manual.md`: the `## Tasks` section (job shapes, "A good handoff
   carries …") goes; the Default loop loses step 5's "The review handoff carries the retained-evidence path …", the
   hand-written handoff its `removed by R-182 (T-07)` mark pointed at, and the mark (its source names T-07 now); step 2
   names `--seam <path>` beside `--note`, in place of the removed section's "a starting seam offered as a lead". The
   coordinator's message with every module on went from 8,516 to 8,156 ≈tokens; its budget in
   `test/runtime/context-message.test.ts` is now that size, with no headroom, as R-067 set it; the reference
   `test/runtime/context-message/owner-facing-coordinator.md` was rewritten with `node --test
   test/rewrite-references.ts` and read in `git diff` (the three manual edits only).
6. **Docs (Change 4).** `docs/commands.md`: the spawn synopsis shows `[--seam PATH]`; "By the ticket's number" says the
   task is built from the ticket's sections in the published copy and the record's criteria, and describes `--seam`
   (`NO_SEAM`), `--note` (`BAD_NOTE`) and their order; the land paragraph no longer says the ticket is "the `Ticket:`
   path its task named". `docs/jobs.md` → "How a job gets its ticket": what the task holds, section by section, the
   survey's sentence, the reviewer's task, the seam and the lead, and that a continuation's task is the instruction
   alone.
7. **Tests.** New: `test/job/spawning.test.ts` (the golden of a worker's task with every section, seam and lead; a
   ticket with a missing and an empty section; a survey ticket; a reviewer's task), `test/cli/spawn.test.ts`
   (`NO_SEAM`; a folder seam in the task; `--seam` twice; the published copy's Outcome, not the checkout's),
   `test/cli/continue.test.ts` (a continuation's task is the instruction alone), `test/runtime/context-message.test.ts`
   (no job shapes or hand-written handoff in the coordinator's message). Changed to the template: the 120-word note test
   and both reviewer task tests of `test/cli/spawn.test.ts`, and the exact task of `test/s1-spawn.test.ts`, through
   `PLANT_TASK`, the plant ticket's task, new in `test/plant.ts`.

## Proof

Before the change, at R-181's commit with the new tests (run by the implementer; AC-6's own run is the main session's):

- `node --test --test-reporter=spec --test-timeout=180000 --test-name-pattern="template of its ticket|leaves out a
  section|survey ticket's worker task|reviewer's task holds its ticket" test/job/spawning.test.ts` → 4 tests, 0 pass,
  4 fail, each on the task: `actual: 'Ticket: spec/features/active/F002-sections/ticket.md\n\n## Lead from the
  coordinator (a lead, not a fact)\n\nsay led'`, `expected: '## Ticket\n\nspec/features/active/F002-sections/ticket.md\n\n## Outcome\n\n…'`;
  for the gaps ticket `actual: 'Ticket: spec/features/active/F003-gaps/ticket.md'`; for the survey `actual: false,
  expected: true` (the task holds no `## Criteria`).
- `node --test --test-reporter=spec --test-timeout=180000 --test-name-pattern="NO_SEAM|--seam of a folder|--seam given
  twice|as the published copy holds it, not as the checkout|120 words stands in its task" test/cli/spawn.test.ts` → 5
  tests, 0 pass, 5 fail: the note's task is `Ticket: …` and the lead; `--seam` is `BAD_ARGUMENT` "limen spawn: unknown
  flag --seam" (exit 2) where `NO_SEAM` (exit 1) and "--seam given twice" are expected; the published Outcome is not in
  the task.

After the change, from the repository root on 2026-12-08, after the last edit:

- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings src/job/spawning.ts src/registry.ts test/job/spawning.test.ts
  test/cli/spawn.test.ts src/job/criteria.ts src/spec/acceptance.ts src/spec/ticket-folders.ts src/project/git.ts
  src/commands/spawn.ts test/cli/continue.test.ts test/runtime/context-message.test.ts test/plant.ts
  test/s1-spawn.test.ts` → exit 0, 13 files (AC-8's four files among them).
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- AC-1: `node --test --test-timeout=180000 test/job/spawning.test.ts` → 14 tests, 14 pass, 0 fail.
- AC-2: `node --test --test-timeout=180000 test/cli/spawn.test.ts` → 112 tests, 112 pass, 0 fail.
- AC-3: `node --test --test-timeout=180000 test/cli/continue.test.ts` → 57 tests, 57 pass, 0 fail.
- AC-4: `node --test --test-timeout=180000 test/runtime/context-message.test.ts` → 55 tests, 55 pass, 0 fail.
- AC-5: `node --test --test-timeout=180000 test/templates.test.ts` → 14 tests, 14 pass, 0 fail.
- `node --test --test-timeout=180000 test/s1-spawn.test.ts` → 19 tests, 19 pass, 0 fail.
- `node --test --test-concurrency=4 --test-timeout=180000 test/references.test.ts test/structure.test.ts
  test/templates.test.ts test/registry.test.ts test/help.test.ts` (comment, identifier and registry scans after the
  last edit) → 152 tests, 152 pass, 0 fail.
- Earlier in the run, before the rename of Done 1's reader (a T-18 scan refused `publishedTicket`) and the last comment
  edits: `test/limit-registry.test.ts test/spec/acceptance.test.ts test/config.test.ts test/cli/ticket.test.ts` with
  the scans above → 366 pass, 0 fail; `test/cli/board.test.ts test/cli/status.test.ts test/cli/workspace.test.ts
  test/operation.test.ts test/job/criteria-runs.test.ts` → 92 pass, 0 fail.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-182.fails test/job/spawning.test.ts
test/cli/spawn.test.ts` → exit 0 ("fail at HEAD (exit 1)"), the main session's run before review round 1: 15 tests, 10
pass, 5 fail, each for the expected reason:

- `test/job/spawning.test.ts`: the four template tests (T-07's worker template, the section left out, the survey's
  sentence, the reviewer's task): HEAD's task is `Ticket: <path>` and the lead.
- `test/cli/spawn.test.ts`: the file, at load (`SyntaxError`: HEAD's `test/plant.ts` exports no `PLANT_TASK`), so its
  five new tests did not run at HEAD one by one; the implementer's run under `## Proof` shows them failing on R-181's
  code (`--seam` an unknown flag, the published Outcome not in the task).

The main session's runs (D-161 (a)): AC-7, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-182.gate` → exit 0 (3472 / 3472 tests, and the tools' 800 / 800); AC-6 as above.

## Deviations

1. **How a survey ticket is known.** A survey ticket has no mark of its kind (R-157 Decision (3)), and T-34 (2) defines
   it by what its Acceptance holds, so `isSurvey` asks that the record's criteria hold both lines `surveyCriteria`
   writes for the ticket's number; a survey ticket whose owner rewrote either line gets the reviewer's sentence.
2. **Where the sections and the seam are read.** The sections come from the published copy's text, the one the
   criteria come from (Change 2's parenthesis); the seam is checked at the spawn's base commit in the job's repository,
   which in a workspace is the child repository, whose files the job works on, while the copy is the workspace's.
3. **The seam and the lead follow any spawn's task**, a module role's and a group member's too, as the lead did, and
   stand before a review's block.
4. **A workspace's ticket task** names the ticket's absolute path under `## Ticket` and keeps the line "Repository:
   <repo>. Work only in this repository." before it, as the workspace's task did.
5. **A ticket's reviewer keeps `TICKET_NOT_AT_BASE` at its candidate**, which the old `Ticket:` line gave it through
   `assertTicketsAtBase`; `taskCriteria` now checks the ticket's path itself for both roles.
6. **The manual's step 2 names `--seam`** (about 14 words) in place of the removed section's seam sentence, so the
   coordinator learns the flag from its message; the budget is lowered to the new size rather than left with
   headroom.
7. **`docs/commands.md`'s land paragraph** is changed beside the spawn text, since it named the task's `Ticket:` path.
8. **The checkout test** edits the ticket without a commit: a commit after the publication refuses with
   `TICKET_NOT_PUBLISHED`, so an uncommitted edit is the change after the base commit that a spawn can meet.

## Open points

1. `templates/worker.md:14` still says "Match the shape of the task … A task that names no shape is a slice." No task
   names a shape now, and a survey is known from its `## Criteria`; and `:17` says a spec path in the task that does
   not exist is a fault of the task, which code now checks (`TICKET_NOT_AT_BASE`). Both are prose outside this ticket's
   Change; a ticket that reads the worker's text (T-09) can cut or rewrite them.
2. A reviewer whose reviewed job's record names no ticket gets only `## Ticket` and its block; its label still falls back
   to the task's first line, now `## Ticket`. `ticketWork` finds only workers whose record names the ticket, so this
   needs a reviewed branch whose newest job lost its ticket, which no path makes today.
3. The owner's decisions for the ticket (R-179) and the prior-findings path (R-183) are not in the task; the template
   leaves no empty slot for them. Until R-183, the manual's step 6 still gives a repair or a re-review its findings
   file through `--note` (`'Fix the blocking findings in main:<path>.'`, `'Prior findings: main:<path>.'`), which is
   that ticket's to replace.
4. **A seam in a `planned/` ticket's folder** (`review.md`, round 1, note 3): `--seam` is checked at the base before
   the start commit, so for a worker of a `planned/` ticket a seam inside `spec/features/planned/FNNN-*` passes and is
   missing at the job's base, and the same path under `active/` is refused; for R-183, which changes the spawn's task
   next (D-092).

After review round 1 the main session fixed `docs/jobs.md`'s order of a reviewer's task (seam and lead before the
review block), a `docs/` fix of a `PASS` round (D-053 (2)); `node --test test/references.test.ts
test/structure.test.ts test/help.test.ts` → exit 0 (103/103).

## Unmeasured

- Whether code-built tasks change job outcomes (rounds per ticket, same-task pass^k): `unmeasured`, M-11 and M-05.
- The task as the job's model sees it under the bridge: `unmeasured`, M-02.
- The coordinator's context message size on the seat: `unmeasured` there, M-01; the budget test (M-13) passes here.
