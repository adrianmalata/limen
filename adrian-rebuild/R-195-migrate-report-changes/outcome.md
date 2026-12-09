<!-- PL: Wynik R-195 (szkic implementera): raport `limen migrate` nie drukuje już linii dla folderu, który jest już
rekordem (ostatnia linia podaje ich liczbę), linii dla zadania bez znacznika bez gałęzi abandon (liczy je linia
`markers:`, z dopiskiem o gałęziach bez czubka) ani linii modułu nieużywanego (`modules: none in use`, a linia pliku
limitów tylko po linii modułu). Testy napisane najpierw padały przed zmianą (8 z 12 wybranych); po zmianie AC-1–AC-4
przechodzą. Stan: zamknięty, bramka zielona, recenzja PASS w rundzie 1 (dwie uwagi do docs poprawione). -->

# R-195 outcome

## What was done

- Change 1, `src/job/migration.ts` `reportLines`: a folder step of kind `current` gets no line. The last line with
  nothing to do is `nothing to do: every job folder holds a record (<c>)`, `<c>` the count of the folders already
  records; the other last line is unchanged. `stepLine` now takes only the three other kinds
  (`Exclude<FolderStep, { kind: "current" }>`), so its `already a record` branch, which nothing reached any more, is
  gone.
- Change 2, `markerLines`: the line `job <id>: left without a marker: <why>` is printed only for a step left without a
  marker whose `unsaved` is set; its text is unchanged. `leftWithout` now takes the `UnsavedBranch`, since the first
  reason's text (`no limen/abandon/<id> with its worktree gone`) is printed nowhere any more. The `markers:` line, when
  at least one finished job is left without one, ends `, none with an abandon branch that lacks its tip` or `, <u> of
  them with an abandon branch that lacks its tip, named above`; with none left it is as before. The lines of the
  markers written, or that would be, are unchanged.
- Change 3, `moduleLines`: a line `module <name>: <use>` only for a module whose use is not `not in use` (so `in use
  (…)` or `unknown (…)`); with none, the one line `modules: none in use`. The `job archive: …` line is unchanged and
  keeps its place. The limits file's line with `land-owner` follows only when at least one module line is printed.
  The use `not in use` is now the constant `NOT_IN_USE`, which `moduleUses` writes and `moduleLines` compares.
  With damaged archived records, research and quality are each in use or unknown, so `modules: none in use` and the
  `job archive:` line never stand together (T-01).
- Change 4: the tickets, board and hook lines are untouched.
- Change 5: the file's header comment, and the doc comments of `MarkerStep`, `reportLines`, `markerLines`,
  `moduleLines`, `leftWithout` and `stepLine`, say what the report names and what it counts.
- Change 6, `docs/jobs.md` → The job record, the paragraph that begins "A project whose job folders an older Limen
  wrote": the report names each module in use or unknown, else says `modules: none in use`, and names where the owner
  switches one on only after a module's line; an unknown module is named instead of being left out as not in use; it
  lists every folder it migrates, moves or finishes, and its last line counts the folders already records (both forms
  quoted); it names each job it marks and each finished job left without a marker whose `limen/abandon/<id>` lacks the
  tip of the job's branch, and the `markers:` line counts all of them, with both endings quoted; a finished job left
  without a marker stays in `.limen/jobs/`, where `limen status` lists it (link to Finished jobs).
- Change 7, `test/cli/migrate.test.ts`, written first:
  - New: "a run over job folders that all hold records names none of them and counts them in its last line" (two done
    records that already hold a `landed` marker; no line ends `: already a record`, the last line is `nothing to do:
    every job folder holds a record (2)`).
  - Changed to the new lines:
    - "a second run has nothing to do, exits 0 and changes nothing": its last line now ends `(1)`.
    - "the marker step marks a job land's closing commit names and an abandoned one with its worktree gone, and counts
      the rest" (was "… and names the rest"): the markers line ends `, none with an abandon branch that lacks its tip`,
      and no line starts `job <open id>:`.
    - "a second run after the marker step writes no marker, changes nothing and counts the job still without one" (was
      "… names the job …"): the markers line `markers: 0 landed and 0 abandoned written; 1 finished job left without
      one, none with an abandon branch that lacks its tip` is present.
    - "the marker step writes no abandoned marker when limen/abandon/<id> lacks the tip of the job's branch, and names
      why": also the line `…; 1 finished job left without one, 1 of them with an abandon branch that lacks its tip,
      named above`.
    - "the report names github, group, picture, research and quality in use by their evidence and where the owner
      switches them on, no module not in use, and writes no limits file": the five in-use lines and the limits file's
      line, and no line in the whole report ends `: not in use`.
    - "the report says modules: none in use in a project with no evidence of any, with no module not in use and no
      switch line, and writes no limits file" (was "the report names every module not in use …"): the module block is
      `["modules: none in use"]`, no `not in use` line and no limits file's line in the whole report.
    - "the report names a damaged archived record it could not read and calls the modules a job role shows unknown":
      the block is the two `unknown` lines, the `job archive:` line and the limits file's line, and no `not in use`
      line.
  - The helper `moduleLines` took lines 1–7 by position; it now takes the lines right after the first line while they
    start with `module `, `modules: ` or `job archive: `, so each test still asserts the exact block and its place. The
    helper `notInUse` returns the lines of the whole report that end `: not in use`.

## Proof

Each command was run from the repository root.

- Before the change (tests written, `src/job/migration.ts` unchanged): `node --test
  --test-name-pattern="nothing to do|hold records|marker step|second run after the marker|module|damaged archived"
  test/cli/migrate.test.ts` exited 1: tests 12, pass 4, fail 8. The 8 that failed are the new and changed tests above,
  each for the expected reason:
  - `✖ a second run has nothing to do, exits 0 and changes nothing`: the report ended `nothing to do: every job folder
    holds a record` (no count), after `job 2026-11-09-again-1a2b3c4d: already a record`.
  - `✖ a run over job folders that all hold records names none of them and counts them in its last line`: actual
    `[['job 2026-11-20-one-1a2b3c4d: already a record', 'job 2026-11-20-two-5e6f7a8b: already a record'], 'nothing to
    do: every job folder holds a record']`, expected `[[], 'nothing to do: every job folder holds a record (2)']`.
  - `✖ the marker step marks … and counts the rest`: the line `markers: 1 landed and 1 abandoned written; 1 finished
    job left without one, none with an abandon branch that lacks its tip` was missing; the report had `job
    2026-11-17-open-9c0d1e2f: left without a marker: no closing commit of land names it, and no
    limen/abandon/2026-11-17-open-9c0d1e2f with its worktree gone`.
  - `✖ a second run after the marker step … counts the job still without one`: the markers line was `markers: 0 landed
    and 0 abandoned written; 1 finished job left without one`.
  - `✖ the marker step writes no abandoned marker when limen/abandon/<id> lacks the tip …`: actual `[undefined, true,
    false]`, expected `[undefined, true, true]` (the count's ending was missing).
  - `✖ the report names github, group, picture, research and quality in use …`: the block held `module workspace: not
    in use`, and `notInUse` returned it.
  - `✖ the report says modules: none in use …`: the block was the six `not in use` lines and the limits file's line.
  - `✖ the report names a damaged archived record …`: the block began with four `not in use` lines.
- AC-1: `node --test test/cli/migrate.test.ts` exited 0: tests 76, pass 76, fail 0.
- AC-2: `npx tsc --noEmit` exited 0.
- AC-3: `npx biome check --error-on-warnings src/job/migration.ts test/cli/migrate.test.ts` exited 0 ("Checked 2
  files … No fixes applied.").
- AC-4: `git grep -n "modules: none in use" -- src/job/migration.ts docs/jobs.md` exited 0, with hits in
  `docs/jobs.md:79` and `src/job/migration.ts` (the doc comment and the line itself).
- AC-5 (judgment): the report names each folder the run migrates, moves or finishes, each removed file, each marker
  written, each refusal and line it cannot convert (tickets, board, hook: unchanged), each module in use or unknown,
  and each job whose abandon branch lacks its tip; it counts the folders already records in the last line and every
  job left without a marker in the `markers:` line. The tickets, board and hook steps keep their one line each. No
  module reads `not in use` any more: a module that only a job record could show is `unknown (<n> damaged record(s))`
  while archived records are damaged, as before, and it now gets a line where a module not in use gets none (T-01).
- Related scans: `node --test --test-concurrency=4 test/structure.test.ts test/references.test.ts
  test/registry.test.ts test/integrations/secret-scan.test.ts test/config.test.ts test/help.test.ts` exited 0: tests
  169, pass 169, fail 0.
- `node adrian-rebuild/tools/check.mjs` exited 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` exited 0.
- The full gate was not run (D-161 (a)); the main session runs it.

## Deviations from the ticket

- None in behaviour. Beyond the letter of Change 5: `stepLine` lost its dead `already a record` branch (its parameter
  type now excludes `current`), and `leftWithout` lost its dead first-reason branch (it takes the `UnsavedBranch`);
  both follow from Changes 1 and 2, and no line they print changed.
- The test helper `moduleLines` changed from a fixed slice to the contiguous module block, since the block's length
  now varies; the tests still assert the exact block right after the first line.

## Open points

- A project with no job folder at all ends its report `nothing to do: every job folder holds a record (0)`, which is
  the ticket's form with `<c>` = 0.
- The doc comment of `markerLines` (`src/job/migration.ts`) says `limen status` lists a record left without a marker;
  `limen status --all` does, since plain `status` prints no job rows (review note 1). `docs/jobs.md` was fixed; the
  comment, a code file's, is for R-086, which makes comments resolve.

## Unmeasured here

- How long the report of `limen migrate --dry-run` is on the seat's two projects at a0.8.0's deployment, whose
  runbook is written from this release (ticket → Risk): `unmeasured`; no `## Measurement` metric (M-NN) covers it.

## Fails before

The main session's own run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-195.fails` → exit 0. It ran the changed test file at HEAD (`test/cli/migrate.test.ts`):
76 tests, 68 pass, 8 fail. The 8 that fail are the new and changed tests:

- `✖ a second run has nothing to do, exits 0 and changes nothing`
- `✖ a run over job folders that all hold records names none of them and counts them in its last line`
- `✖ the marker step marks a job land's closing commit names and an abandoned one with its worktree gone, and counts the rest`
- `✖ a second run after the marker step writes no marker, changes nothing and counts the job still without one`
- `✖ the marker step writes no abandoned marker when limen/abandon/<id> lacks the tip of the job's branch, and names why`
- `✖ the report names github, group, picture, research and quality in use by their evidence and where the owner switches them on, no module not in use, and writes no limits file`
- `✖ the report says modules: none in use in a project with no evidence of any, with no module not in use and no switch line, and writes no limits file`
- `✖ the report names a damaged archived record it could not read and calls the modules a job role shows unknown`

## Gate

`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-195.gate` → exit 0: 3658 tests, 3658 pass,
then 800 tests, 800 pass; 0 fail.

## Review

Round 1 `PASS` (`review.md`): AC-1–AC-5 met, two notes on `docs/jobs.md`, fixed by the main session (D-053 (2));
note 1's twin in a doc comment is an open point above.
