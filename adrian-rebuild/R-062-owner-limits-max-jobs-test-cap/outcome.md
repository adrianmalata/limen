<!-- PL: Wynik R-062 (noc 3–4.12). `limits.json` dostał `maxJobs` (wymagane, bez wartości domyślnej, LIMITS_FIELD)
i `testLineCap` (`{lines, path}`, ścieżka literalna); jedna funkcja `holdJobSlots` pilnuje limitu w każdej ścieżce
startu (spawn, continue, start grupy, wznowienie po limicie), cap przy land czyta tylko `testLineCap`, zignorowane
wpisy widzi koordynator, a `limen migrate` raportuje brakujące `maxJobs` i zdanie z vision. Poprawki rundy 1
(Decyzja 8): komentarz i docs startu grupy mówią, co robi wyścig, linie ponad 120 kolumn zawinięte, skan T-11; rundy 2
(Decyzja 9): deterministyczny test wyścigu o slot i dwa nagłówki testów. Bramka 2605/2605, `fails-before` 23 z 443;
stan: zamknięty. -->

# R-062 outcome: owner limits `maxJobs` and `testLineCap`

## What was done

1. `limits.json` fields (Change 1), `src/project/limits.ts`: `maxJobs` (an integer of at least 1) and `testLineCap`
   (exactly `lines`, an integer of at least 1, and `path`, a one-line path that does not start with `/` and has no `..`
   segment) join `LIMITS`, so `limitsOf` validates them with `eachField` like the other entries; an invalid
   `testLineCap` is ignored with its `BadData`, which names the part that does not hold (`testLineCap.lines`,
   `testLineCap.path`, an unknown `testLineCap.glob`). The new `maxJobs(root)` reads the copy's file and throws
   `LIMITS_FIELD` (environment, exit 4, `next` null) when the file is missing, is no JSON object, sets no `maxJobs` or
   sets an invalid one. The message names the copy's file, the field, what it expects and the owner channel's
   `land-owner`. There is no code default. `ignoredText` gives an ignored entry without its file prefix.
2. One check of the job limit (Change 2): new module `src/job/job-slots.ts`, `holdJobSlots(view, root, starting, what)`.
   It counts every job of the project whose state is `starting` or `running` (any role) and refuses `MAX_JOBS`
   (refused, exit 1, `next` `limen status`) when those jobs plus `starting` pass `maxJobs`. The message names
   `maxJobs`, the file and each job that holds a slot (id, role, label). The check is a `view.hold` fact
   (`"free"`), so the runner reads it again under the jobs lock before the first write, as `checkMemberSlot` does.
   Callers:
   - `validateSpawn` (`src/job/spawning.ts`), which spawn, review spawn, keeper, the GitHub jobs, a group's team jobs and
     its member launches go through. `noteRunningJobs` became `warnLabel`: the "N jobs already running; starting
     another" note is gone, and the two label warnings stay.
   - `validateContinue` (`src/job/continuation.ts`), which `limen continue`, the group round driver and the seat
     sweep's resume go through.
   - `validateGroupStart` (`src/job/group-control.ts`, `holdTeamSlots`) for all the teams to start at once, in both the
     new-run and the run-again branch, so a start refuses before it writes its run when the running jobs plus its
     teams pass `maxJobs` ("the 2 team jobs of this group start would make 2 jobs run at once").
   - The sweep's resume (`src/runtime/resuming.ts`): `wonElsewhere` became `heldBack`, which also takes `MAX_JOBS`.
     A resume over the limit prints `not resumed <id>: … (MAX_JOBS)`, is no failure, and stays due.
   - Registry (`src/registry.ts`): `MAX_JOBS` is declared on `spawn`, `continue` and `group start` (`JOB_LIMIT`).
     `LIMITS_FIELD` is an environment code, so no entry declares it, as for `LIMITS_UNREADABLE`.
3. Test-line cap (Change 3), `src/job/landing.ts`: `landTestCap` reads `plantLimits(root).limits.testLineCap` of the
   copy. It counts the lines below `:(literal)<path>` with `git diff --numstat` and `git grep -c`, and refuses
   `TEST_LINE_CAP` as before when the lines pass `lines` and the branch adds more than it removes. The refusal states
   the lines, the excess over the cap and the lines to remove in the branch, and names the copy's limits file,
   `testLineCap` and `land-owner`. With no `testLineCap` there is no cap. `testLineCap(vision)`, `VISION` and the
   `projectText` read are gone. A limits file that cannot be read ends the land in `LIMITS_UNREADABLE` (through
   `plantLimits`).
4. Ignored entries reach the coordinator (Change 4), `src/runtime/context-message.ts`: the coordinator's message ends
   with the part `## Ignored limits (.agents/limen/limits.json)`, one intro line and one `- <field>: expected …, got …`
   line per ignored entry. It is there only when an entry is ignored, so the message is unchanged otherwise (the
   `owner-facing-coordinator.md` reference shows no such part). The job log keeps its line (`job-setup.ts`, unchanged).
5. `limen migrate` report (Change 5): `settingLines(root)` in `src/project/owner-drift.ts`, printed by
   `reportLines` after the drift lines (`src/job/migration.ts`, new report field `settings`). It reads the published
   copy's files, or HEAD's while the project has no copy, as the drift report does. It prints `maxJobs: … sets no
   valid maxJobs, so every job start refuses until the owner sets maxJobs, an integer of at least 1, there through
   the owner channel's land-owner` and `testLineCap: … spec/vision.md caps test/ at 3,500 lines in a sentence Limen no
   longer reads; the owner sets "testLineCap": {"lines": 3500, "path": "test"} in .agents/limen/limits.json …`. It
   writes nothing.
6. Fixture (Change 6), `test/plant.ts`: `PLANT_MAX_JOBS = 100`. The new `writeLimits(root, fields)` writes the limits
   file with that `maxJobs`. `switchModules` goes through `writeLimits`, and `plant()` always commits a limits file,
   so every plant's copy and every worktree of it holds `maxJobs`. The tests of the limit write their own.
7. Docs and templates (Change 7):
   - `docs/setup.md`: a new section "Limits file" covering both fields, the refusals, the migrate report and the
     ignored-entries part; the Owner files and step-2 lines updated.
   - `docs/jobs.md`: "Job limit" and "Test-line cap" under Limits, the Plant limits bullets and example (with
     `maxJobs`), the migrate report, and the `MAX_JOBS` resume line.
   - `docs/commands.md`: a "Job limit" paragraph (`MAX_JOBS`, `STATE_CHANGED` of a race, `LIMITS_FIELD`), the new
     `TEST_LINE_CAP` text, and the sweep's resume line.
   - `templates/manual.md`: the A-014 lines (Default loop step 1's proposal of parallel workers) and the T-11 sentence
     (Own work) are gone, with their `removed by R-062 (A-014)` and `removed by R-062 (T-11)` markers.
   - `templates/worker.md`: the vision sentence now names `testLineCap`, shorter than before, so the worker's T-09
     budget holds.
   - The references in `test/runtime/context-message/` are rewritten with `node --test test/rewrite-references.ts`
     (`owner-facing-coordinator.md`, `worker.md`, `worker-continuation.md`, `worker-picture.md`; the diff is only those
     sentences).
8. Tests (Change 8):
   - `test/project/limits.test.ts`: `maxJobs` accepted and each refused form; `testLineCap` accepted (two forms) and ten
     refused forms; the unknown-key message lists the new fields.
   - `test/cli/spawn.test.ts`:
     - `LIMITS_FIELD` for a missing file, a non-object, no field and an invalid value, each with exit 4, the exact
       message, the snapshot unchanged and no job folder;
     - `MAX_JOBS` for a spawn and for a review spawn with `maxJobs` 1 and one running record;
     - two concurrent spawns with one slot: one starts, the other ends with `MAX_JOBS` or `STATE_CHANGED`, one job folder.
   - `test/cli/continue.test.ts`: `MAX_JOBS` for `continue`.
   - `test/cli/group.test.ts`: `MAX_JOBS` for a two-team start with `maxJobs` 1, both numbers named.
   - `test/runtime/resuming.test.ts`: a `MAX_JOBS` resume is a line and no failure, and the next run resumes it.
   - `test/cli/land-refusals.test.ts`: the two `TEST_LINE_CAP` tests rewritten to `testLineCap` (path `checks`, and
     `test/` lines outside it are not counted; the copy's cap, not a commit on main).
   - `test/cli/land.test.ts`: with no `testLineCap` a land passes though the vision's sentence caps `test/` below it.
   - `test/hook/communication.test.ts`: the coordinator's message names an ignored `handoffPercent` 150.
   - `test/cli/migrate.test.ts`: `--dry-run` and the run name a missing `maxJobs` and the vision cap and write neither
     file; no line while both hold.
9. Review round 1's fixes (`ticket.md` → Decision 8):
   - F1: the doc comment of `holdTeamSlots` (`src/job/group-control.ts`) and `docs/commands.md` → Job limit now say
     what a race does, as the code ends it; the mechanism is unchanged. The start's own check is read again under the
     groups lock (`.limen/groups`), so a slot that another start takes before that re-check ends the start in
     `STATE_CHANGED` (exit 3) with nothing written. A slot taken after it meets only the team spawns' own checks, each
     held under the jobs lock. The runner turns a refusal at that re-check into `STATE_CHANGED` (`readAgain`,
     `src/operation.ts`), so the first team with no free slot ends its spawn in `STATE_CHANGED`, never `MAX_JOBS`.
     `startTeams` records that team as the run's `startFailure` and throws `GROUP_PARTIAL_START` with the team failure's
     class, transient, so exit 3, with the same command in `next`; the teams before it run. That command, run again,
     refuses `MAX_JOBS` in its validate while the slots stay taken, then starts the teams left. This is the existing
     partial start, whose test (`GROUP_PARTIAL_START: … exit 3 …`, `test/cli/group.test.ts`) shows the path for another
     held fact of a team spawn.
   - F2: the diff's comment lines over 120 columns (a tab counted as 2, as Biome counts it) are wrapped at 120, words
     unchanged: `src/project/limits.ts` (the `maxJobs` and `noMaxJobs` doc comments), `src/project/owner-drift.ts` (the
     header and the `OLD_CAP` doc comment), `test/plant.ts` (the `writeLimits` doc comment) and the header comments of
     `test/cli/spawn.test.ts`, `test/cli/continue.test.ts` and `test/runtime/resuming.test.ts`. The diff's lines over
     120 columns that are strings or test names stay as they are, since F2 names comments.
   - F3: `test/structure.test.ts`, beside the other scans of `src`, `hook`, `bin` and `seat` (T-29), adds `T-11: no
     module of src/, hook/, bin/ or seat/ but the migrate report names the vision and matches a digit with a regular
     expression`. It parses each runtime file with TypeScript. A file names the vision when its code holds the path
     `spec/vision.md` in a string or a name that holds `VISION`; it takes a number out of the text when it holds a
     regular expression literal, or a pattern given to `RegExp`, that matches a digit (`\d` or `0-9`). Comments count
     for neither. The test asserts that the files that do both are exactly `src/project/owner-drift.ts`, the migrate
     report (Change 5).
10. Review round 2's fixes (`ticket.md` → Decision 9):
    - F4: `test/job/spawning.test.ts` adds `two spawns of one project checked before either writes while one job slot
      is free start one job, and the second ends in STATE_CHANGED`. It has the form of the continuation test
      (`test/job/continuation.test.ts:13`) and goes through `checkedSpawn` and `startChecked`, the checked operation of
      `test/operation.test.ts`'s spawn test. The test sets `maxJobs` 1 and runs the checks of both spawns before either
      writes. The first job starts, and its task `block` keeps it running, so it still holds its slot when the second
      one's re-check reads the slot again. The second rejects with class `transient` (exit 3, T-02), code
      `STATE_CHANGED`, `next` its own command line, and the message `the job slots of <root> changed since the command
      checked it, …`, which names the fact `holdJobSlots` holds, so the re-check under the jobs lock is what ends it.
      `.limen/jobs` then holds only the first job. The file is the test file of `src/job/spawning.ts`, whose operation
      the test drives (T-29 (1)), as `continuation.test.ts` is for `checkContinue`; its header line names the new
      test. The process race test in `test/cli/spawn.test.ts` stays.
    - F5: the header of `test/cli/group.test.ts` now says "a start refuses when the running jobs and its teams together
      are more than maxJobs (A-014)". The header of `test/cli/migrate.test.ts` now says "It also names the owner
      settings to set (R-062): maxJobs when the limits file has no valid one, and testLineCap when the vision still
      holds the old test cap sentence, which Limen no longer reads."

## Proof

The main session's gate (AC-4): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-062.gate` →
exit 0, 2603 / 2603, 573.5 s, `test/cli/github.test.ts` included; its `fails-before.mjs` run (AC-3) is under
`## Fails before`.

The implementer's runs, all from the repository root, the runs of its scope (D-161 (a)):

| Command | Exit | Tests |
|---|---|---|
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings src/ test/ hook/ seat/` | 0 | 351 files |
| `node --test test/cli/spawn.test.ts test/cli/continue.test.ts test/cli/land.test.ts test/cli/migrate.test.ts` (AC-1) | 0 | 149 / 149 |
| `node --test test/hook/communication.test.ts test/runtime/resuming.test.ts` (AC-2) | 0 | 98 / 98 |
| `node --test test/project/limits.test.ts test/runtime/context-message.test.ts test/templates.test.ts test/registry.test.ts test/structure.test.ts test/config.test.ts test/boundary.test.ts test/project/modules.test.ts test/help.test.ts test/operation.test.ts test/runtime/job-setup.test.ts test/hook/handoff.test.ts test/job/landing.test.ts test/job/spawning.test.ts test/job/continuation.test.ts test/job/group-control.test.ts test/project/published-copy.test.ts` (with the AC-2 files) | 1, then 0 after one test fix | 451: 450 pass, 1 fail (my new test lacked the fixture folder, fixed); `limits.test.ts` again 18 / 18 |
| `node --test test/cli/group.test.ts` (with spawn and continue) | 0 | 101 / 101 |
| `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts` | 0 after two test fixes | 54 / 54 (first run: 2 of my new assertions were wrong: the count line goes to stdout, and land deletes the merged branch) |
| `node --test test/runtime/wrapper.test.ts test/s3-finish-wake.test.ts` | 0 after one test fix | first run 45 / 46: the start-queue test's regex expected a line before `queued late`, the removed note; then `s3-finish-wake.test.ts` 9 / 9 |
| `node --test test/cli/keeper.test.ts test/cli/workspace.test.ts test/cli/status.test.ts test/cli/init.test.ts test/cli/replay.test.ts` | 0 | 84 / 84 |
| `node --test test/s1-spawn.test.ts test/s9-housekeeping.test.ts test/s6-keeper.test.ts test/s4-steering.test.ts` | 0 | 40 / 40 |
| `node --test test/s8-groups.test.ts test/group-extensions.test.ts test/plant.test.ts test/references.test.ts test/outcome.test.ts test/snapshot.test.ts test/project/owner-files.test.ts test/project/coverage-rule.test.ts` | 0 | 111 / 111 |
| `node --test test/rewrite-references.ts` | 0 | 91 / 91 (after the shorter worker sentence; the first rewrite run failed the worker's T-09 budget, 2814 over 2804) |
| `git grep -n -e 'holds at most' -e 'already running; starting another' -- src/job/landing.ts src/job/spawning.ts` (AC-6) | 1 | no match |
| `node --test test/cli/github.test.ts` | 1 | 56 / 81. All 25 failures are `github poll`'s `GITHUB_CONFIG: unsafe owner or permissions on /tmp`, the condition `adrian-rebuild/tools/gate-env.mjs` gives the gate a private `TMPDIR` for. The seat of this run allows no `TMPDIR` outside the repository, so these run only in the main session's gate. Not run again. |

Each re-run above came after a change of the failing test's own code, never to get a flaky test green (D-029).

The fix round's runs (Decision 8, D-161 (a): the tests of its scope, no full gate), all from the repository root, after
the last change under `src/`, `test/` and `docs/`:

| Command | Exit | Tests |
|---|---|---|
| `node --test --test-name-pattern='T-11' test/structure.test.ts` (F3's test, right after it was written) | 0 | 1 / 1 |
| `npx biome check --error-on-warnings` on the eight `.ts` files of the round | 1, then 0 | first run: Biome's formatter would split the scan's long `if` condition; `ts.isTemplateLiteralToken` shortened it; 8 files |
| `npx tsc --noEmit` | 0 | — |
| `node --test test/structure.test.ts test/help.test.ts test/project/limits.test.ts test/cli/group.test.ts test/cli/migrate.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/runtime/resuming.test.ts` | 0 | 278 / 278 |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 395 files |
| `git diff HEAD -U0 -- '*.ts'` filtered by `grep -E` for comment lines over 120 columns, a tab as 2 | — | none left in the diff's comments |

F3's failure at `HEAD` is the main session's `fails-before.mjs` run: this session may not make a temporary folder
(`mktemp` was refused), so the implementer did not unpack `HEAD`. What the scan finds there, read with `git grep`: of
the runtime files of `HEAD`, five name the vision (`hook/communication.ts`, `src/job/landing.ts`,
`src/project/owner-files.ts`, `src/project/setup.ts`, `src/runtime/context-message.ts`), and of these only
`src/job/landing.ts` holds a digit pattern, ``/`test\/` holds at most ([\d,]+) lines/`` (`:729`) beside `const VISION =
"spec/vision.md"` (`:734`); `src/project/owner-drift.ts` does not name the vision there. So at `HEAD` the scan returns
`["src/job/landing.ts"]` where the test expects `["src/project/owner-drift.ts"]`, and fails.

Review round 2's fix round (Decision 9, D-161 (a): the tests of its scope, no full gate), all from the repository root,
after the last change under `test/`:

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/spawning.test.ts` (F4's test, right after it was written) | 0 | 4 / 4 |
| the same test, `--test-name-pattern='two spawns of one project'`, with the `holdJobSlots(view, root)` line of `validateSpawn` replaced in the working tree for this run only, then put back (`sha256sum src/job/spawning.ts` the same before and after) | 1 | 0 / 1: `AssertionError [ERR_ASSERTION]: Missing expected rejection.`, `actual: undefined`: with no slot check the second spawn starts a job |
| `npx biome check --error-on-warnings test/job/spawning.test.ts test/cli/group.test.ts test/cli/migrate.test.ts` | 0 | 3 files |
| `npx tsc --noEmit` | 0 | — |
| `node --test test/job/spawning.test.ts test/cli/group.test.ts test/cli/migrate.test.ts test/structure.test.ts` | 0 | 150 / 150 |
| `node adrian-rebuild/tools/check.mjs` (before and after this file's update) | 0 | 0 errors |
| `npx biome check --error-on-warnings .` (AC-5) | 0 | 395 files |
| `grep -nE '^//.{119,}'` over the three test files | — | none of this round's comment lines passes 120 columns |

F4's failure at `HEAD` is the main session's `fails-before.mjs` run. The row with the replaced line above only shows,
in the working tree, that the test fails for the expected reason when the spawn holds no slot. It is no run at `HEAD`.

## Fails before

The main session's run (AC-3) after review round 2's fixes, after the gate (AC-4: `node adrian-rebuild/tools/gate.mjs
--out node_modules/.rebuild-review/R-062.gate` → exit 0, 2605 tests, 2605 pass, 576.6 s, `test/cli/github.test.ts`
included in its private `TMPDIR`): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-062.fails` → exit 0: at `b6f9002` with the changed files under `test/` laid over it,
the 13 changed test files fail as one run (exit 1): 443 tests, 420 pass, 23 fail: the 22 of the run after round 1's
fixes and F4's "two spawns of one project checked before either writes while one job slot is free start one job, and
the second ends in STATE_CHANGED" (`test/job/spawning.test.ts`).

After round 1's fixes (gate 2604/2604, 577.2 s): the 12 changed test files fail as one run: 439 tests, 417 pass, 22
fail: the 21 of the run before the fixes (below) and F3's scan in `test/structure.test.ts`, which finds
`src/job/landing.ts` where it expects `src/project/owner-drift.ts` alone.

Before the fixes, after the gate (2603/2603, 573.5 s): the 11 changed test files, 356 tests, 335 pass, 21 fail:
- the limits (`test/project/limits.test.ts`): `maxJobs` and both `testLineCap` tests, and the unknown-key message of
  `toolCalls`, whose field list now names `maxJobs` and `testLineCap`;
- the job limit: `LIMITS_FIELD` and both `MAX_JOBS` spawns, the race (`test/cli/spawn.test.ts`), `MAX_JOBS` of
  `continue` (`test/cli/continue.test.ts`) and of a two-team group start (`test/cli/group.test.ts`), and the resume held
  by the limit (`test/runtime/resuming.test.ts`);
- the test-line cap: both `TEST_LINE_CAP` tests (`test/cli/land-refusals.test.ts`) and T-11's land with no
  `testLineCap` (`test/cli/land.test.ts`);
- the coordinator's message naming an ignored `handoffPercent` 150 (`test/hook/communication.test.ts`) and the migrate
  report of a missing `maxJobs` and the vision's cap (`test/cli/migrate.test.ts`);
- the reference context messages, whose worker sentence names `testLineCap` now: a spawn's reference
  (`test/cli/spawn.test.ts`) and two continuations (`test/cli/continue.test.ts`);
- the fixture's limits file: the `limits:` log line's field list of `test/s3-finish-wake.test.ts` (stop, timeout and a
  stalled tool), and its start-queue test, which no longer expects the removed note before `queued late`.

`test/runtime/wrapper.test.ts` is in the run with no failing test: it changed only for the fixture (Deviation 4).

The implementer's own run, after the tests were written and before any change under `src/`:

- `node --test test/project/limits.test.ts`: 18 tests, 4 fail. The unknown-key test fails because the field list lacks
  `maxJobs, testLineCap`. The `maxJobs` and both `testLineCap` tests fail with `maxJobs: expected one of the fields
  prepare, toolStall, toolCalls, wakeGrace, handoffPercent or modules, got 2` (and the same for `testLineCap`): unknown
  fields, ignored.
- `node --test --test-name-pattern='LIMITS_FIELD|MAX_JOBS|two spawns started together' test/cli/spawn.test.ts`: 4 / 4
  fail. `LIMITS_FIELD`: exit 0, `started work`, a job folder and branch made. Both `MAX_JOBS` spawn tests and the race
  start a job each.
- `node --test --test-name-pattern='MAX_JOBS|TEST_LINE_CAP|T-11: with no testLineCap|ignored handoffPercent|owner
  setting|no maxJobs and the test cap' <continue, group, resuming, land-refusals, land, communication, migrate>`: 9
  tests, 8 fail, 1 passes.
  - `continue` and `group start` exit 0 and start jobs (`started F001 team-1 m · draft`).
  - Both `TEST_LINE_CAP` tests: no cap without the vision's sentence.
  - The T-11 land test: refused by the vision's sentence.
  - migrate: no setting lines.
  - The context message: no ignored-entries part.
  - The resume: returns the `MAX_JOBS` error as a failure.
  - The one that passes is `the report names no owner setting while …`, a guard of "no line when both hold", which holds
    before too.

## Deviations from the ticket

1. The race: the two starts serialize on the jobs lock and the slot is a held fact, as `checkMemberSlot`. The loser exits
   1 with `MAX_JOBS` when it checks after the winner wrote, or exits 3 with `STATE_CHANGED` when both checked first;
   run again it refuses `MAX_JOBS`. The ticket says "one refuses"; the test accepts either code and requires exactly one
   job folder. `docs/commands.md` says so.
2. Test files:
   - The `TEST_LINE_CAP` refusal tests stay in `test/cli/land-refusals.test.ts`, the refusals' file (T-29), which AC-1
     does not list. `land.test.ts` holds the passing land.
   - "Passes unset" and "a vision sentence alone sets no cap" are one test, since they are one mechanism: with no
     `testLineCap` no cap is read.
3. AC-7 against Change 5: the migrate report reads the old sentence's number from the copy's `spec/vision.md` to print
   it and the `testLineCap` to set (Change 5 asks for "the number it named"). No reader takes a setting from the vision.
   Only `settingLines` in `src/project/owner-drift.ts` reads it, for the report, and `landing.ts` holds no vision read
   (AC-6). This is how I read AC-7 ("no code reads a number from `spec/vision.md`" as a setting); the reviewer's
   judgment.
4. Tests changed only because of the fixture or the removed note:
   - `test/runtime/wrapper.test.ts` and `test/s3-finish-wake.test.ts` write their limits through `writeLimits`, so the
     file keeps `maxJobs`.
   - Two tests that put a folder at the limits path (`group.test.ts`, `wrapper.test.ts`) remove the file first.
   - Three `migrate.test.ts` tests no longer assume the plant has no limits file: "writes no limits file" compares the
     file before and after, or removes it first; the HEAD comparison writes another file content.
   - The s3 start-queue regex no longer expects the note line before `queued late`.
   - The `limits:` log line's field list in s3 names the new fields.
5. `settingLines` reads HEAD's files while a project has no published copy, and nothing in a root that is no Git
   repository, as the drift report beside it does. The ticket names only the copy.
6. `LIMITS_FIELD` during the sweep's resume is a failure of the run, not a held-back line: the ticket names only
   `MAX_JOBS` as held back, and a missing setting is the owner's to see (T-01).
7. Round 1's fixes:
   - F3's test also fails when the migrate report's read stops being found: it asserts that the files which name the
     vision and match a digit are exactly `src/project/owner-drift.ts`, not only that no other file is one. This is the
     form of the dynamic-import scan beside it (`DYNAMIC_IMPORT`), and it shows on the real reader that the scan finds
     such a read. A later ticket that removes the report's read removes the exception with it.
   - F3's "takes a number out of the vision's text" is read as a check code can make: the file names the vision and
     holds a regular expression that matches a digit. A read that takes a number with no regular expression (say
     `Number(line.split(" ")[4])`) passes it; every number read of the vision so far, `HEAD`'s and the report's, is
     such a regular expression.
   - F1's paragraph in `docs/commands.md` also names the race before the start's own re-check (`STATE_CHANGED`, exit
     3, nothing written) beside the one after it, since both are what a race does to a group start.
8. Round 2's fixes: none. F4 names no file, and its test went into `test/job/spawning.test.ts`, the test file of
   the module whose checked operation it drives. It runs in-process, as the continuation test does, so it asserts exit
   3 as class `transient` (T-02's table) and not as a process's exit status.

## Open points

1. Pointers to R-062 for work that D-210 moved to R-152 and R-153 stay, since that work is out of scope here:
   - `src/config.ts:148` `until: "R-062"` for `LIMEN_WORKER_MODEL`. `limen status` prints it as "until R-062", and
     `test/config.test.ts:207,342`, `test/cli/status.test.ts:247` and `docs/commands.md:202` hold it too.
   - `src/runtime/engine.ts:81` and `seat/units.ts:21` (routes).
   - `src/registry.ts:121` (`limen init`, R-153).
   - The `removed by R-062 (A-030)` markers of `templates/manual.md`: Policy precedence, Routes, Default loop and
     Recovery.

   R-152's or R-153's ticket, or the main session, re-points them. Review round 1, note 5: the notes of R-152 and
   R-153 under `## Tickets` name them (D-092's destination).
2. A `running` record whose wrapper died holds a slot until the seat sweep ends it, usually within its minute: the count
   is by state, as Change 2 says, not by live process.
3. While a project's copy has no `maxJobs`, a due quota resume fails each sweep run with `LIMITS_FIELD`. Until 6.1 the
   projects are paused (D-113), so none is expected.
4. Deployment 6.1 (the main session's): set `maxJobs`, and the `testLineCap` that `limen migrate --dry-run` names,
   through `land-owner` before the first start after a0.6.0.
5. Review round 1's note 1 has a twin in `docs/setup.md` → Limits file, which the fix round left alone (outside
   F1–F3): its `maxJobs` bullet lists "the seat sweep's resume after the subscription limit" among the starts that
   "refuse with `MAX_JOBS` (exit 1)", then says the sweep leaves a held-back resume due. The resume does get
   `MAX_JOBS`, but the sweep prints it as a `not resumed … (MAX_JOBS)` line and does not fail, as `docs/commands.md`
   now says. Fixed by the main session after the fix round (D-053 (2)): the bullet names the resume in its own clause.
6. Review round 3, note 1 (D-092, the rounds of fixes spent): the headers of `test/job/spawning.test.ts` (two lines)
   and `test/cli/group.test.ts` (five) run past T-29 (5)'s one line on what the file tests; both were longer than one
   line before this diff. For the stage's gate; no ticket rewrites these headers.

## Unmeasured

- That the job limit keeps two jobs of one project from hitting the subscription window together (A-014's scenario):
  `unmeasured`, M-11 (failure kinds per ticket) and M-09 (time two projects could not both run a job), on the seat at
  9.1.
- Whether the coordinator relays an ignored entry to the owner once its message names it: `unmeasured`, model behaviour
  on the seat, no M-NN names it.
