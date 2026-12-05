<!-- PL: Wynik R-159: Limen sam uruchamia każdy `Check` ticketu i `gateCommand` z `limits.json`, gdy
job piszący z ticketem kończy się `done` — raz na czubek, w osobnym worktree, każdy w osobnym scope poza scope joba, ze
środowiskiem z allow-listy, limitem czasu i ogonem wyjścia w `criteriaRuns`; sweep raz wznawia zgubiony runner, `limen
show` drukuje przebiegi, steer 80 % mówi „Limen runs the checks”. Testy padają na HEAD (fails-before: 24 z 405)
i przechodzą; zbłąkany plik `src/commands/criteria.ts` usunął Adrian (Decyzja 16), po czym bramka przeszła. Runda
poprawek 1 (Decyzja 17, sześć uwag recenzji): spacja w komentarzu, zdanie o ostateczności w docs/jobs.md, sprzątanie
worktree i TMPDIR po drugiej utracie runnera, asercja testu łaski sweepa, odczyt czubka tylko przy końcu `done`, nowy
przebieg przy nieczytelnym rekordzie rodzica; trzy nowe testy padały przed poprawką. Stan: zamknięty, bramka
2937/2937, recenzja PASS w rundach 1–2. -->

# R-159 outcome

## What was done

1. **`gateCommand`** (Change 1, Decision 1): `src/project/limits.ts` reads `gateCommand`, a shell command that is not
   empty, from the published copy's `limits.json`; `gateCommand(root)` gives the command or, when the file is missing,
   no JSON object, or sets no valid value, the reason that names the copy's file and the field (the shared `noSetting`
   now serves `maxJobs` too). `settingLines` (`src/project/owner-drift.ts`) adds the `gateCommand:` line to `limen
   migrate` and `--dry-run` while it is missing.
2. **The pending run at `done`** (Change 2, Decisions 2, 3): `finalizeJob` reads the job's tip before the transition
   (`dueRun`, `src/job/criteria-runs.ts`) and its terminal `set` writes `criteriaRuns: [pending]` in the same write as
   `done`, only for a record with a `ticket` whose role writes; a parent's run with results at the same tip is copied
   with `copiedFrom` instead (a run with exit codes is final for its tip). `afterEnd` first starts the runner, `limen
   criteria <id>` (internal registry entry, `src/commands/criteria-run.ts`), through `startLimen` in the `limen-run-*`
   scope the run names, before `endJobScope`; a failed start goes to the job's log.
3. **The runner** (Change 3, Decisions 4–8): claims the run only when it runs in that scope; makes a detached worktree
   at the tip, `.criteria-<id>` in the repository's worktree root (a dot entry, which prune never removes), under the
   worktree lock; runs each `Check` in the order of its ID's number, then the gate as `AC-gate`, each with `sh -c` in a
   scope of its own (`startCriterion`, `src/runtime/launcher.ts`), its output in `criteria-runs/<sha12>/<ID>` of the job
   folder (`src/job/criteria-output.ts`, opened new by `openOutputSync`, `src/atomic-write.ts`), in the environment of
   `criteriaEnvironment` (`src/config.ts`: `wrapperEnvironment` with the job's `JOB_SETS`, then `engineEnvironment`'s
   removals, a `TMPDIR` of the run's own). A time limit (`[timeout: <m>m]`, else `CHECK_TIMEOUT_MINUTES` 30) TERMs the
   whole scope, waits the stop's grace, then ends the scope by KILL; a normal end also ends the scope, so nothing a
   check detached outlives it. Each result (exit, signal, timedOut, ms, the tail of 20 lines or 4 KiB with the lines and
   bytes cut) is written as it comes through the new any-state writer `writeCriteriaRun` (`src/job/record.ts`); then the
   outcome (`failed` when an ID failed, else `not run` when one has no result, else `passed`) with its reason, then the
   worktree goes.
4. **The sweep** (Change 4, Decision 9): a pending run whose runner was started more than a minute ago and whose scope
   is gone (`scopeState`) gets one more start in a new scope it records first; after the second it is `not run` with
   the reason.
5. **`limen show`** (Change 5, Decision 10): a `criteria-runs` block in both views: `criteria at <sha12>: <outcome>`,
   then per ID `<ID> exit <code> <s>s` (or `timed out after <m> min, ended by <signal>`) and its tail, after `[cut here:
   <n> lines, <b> bytes left out above; the whole output is <path>]` when cut.
6. **The 80 % steer** (Change 6, Decision 11): `deadlineSteerText` takes the record; a writing role whose record holds a
   `ticket` gets "commit your work now; Limen runs the checks."; the comment and the test changed with it.
7. **Texts** (Change 7, Decision 12): `templates/worker.md:31` left; in `templates/manual.md` the R-159 marker and the
   clause "there is no configured check registry" left; `docs/setup.md` (### Limits file), `docs/jobs.md` (the record,
   a new `### Criteria runs`, the migrate line, plant limits) and `docs/commands.md` (the regenerated internal section,
   the `show` block) describe the field, the line and the runs.
8. **Tests** (Change 8, Decision 13): new `test/job/criteria-runs.test.ts`; tests in the seven files AC-2 names; the
   plant writes `gateCommand: "true"`, and `waitJob` also waits until no run of the record is `pending`.
9. **`adrian-rebuild/tools/seat-check.mjs`** (Change 9, Decision 15 (a), after the first gate): the comment of
   `BOOT_ID_FILE` cites `src/platform/linux.ts:737` (was `:730`) and that of `DAILY_STAMP` cites
   `src/runtime/sweeping.ts:76` (was `:74`), the lines this change moved those literals to, so the tool's F10 test
   passes again. Only the two citations changed; the file's Polish summary names no line, so it stays (as R-153's
   change of the same comment kept it).

## Proof

All from the repository root, on 2026-12-05 (D-161 (a): the full gate is the main session's).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/criteria-runs.test.ts` (AC-1) | 0 | 6 pass, 0 fail |
| `node --test test/project/limits.test.ts test/cli/migrate.test.ts test/job/record.test.ts test/job/finalize.test.ts test/cli/sweep.test.ts test/cli/show.test.ts test/runtime/wrapper.test.ts` (AC-2) | 0 | 279 pass, 0 fail |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-159.fails` (AC-3) | 0 | 405 tests, 381 pass, 24 fail at HEAD |
| `node --test` of `test/cli/spawn.test.ts test/cli/continue.test.ts test/s1-spawn.test.ts test/operation.test.ts test/cli/stop.test.ts test/hook/communication.test.ts test/runtime/context-message.test.ts test/templates.test.ts test/runtime/launcher.test.ts test/platform/linux.test.ts` | 0 | 345 pass |
| `node --test` of `test/cli/land.test.ts test/cli/land-refusals.test.ts test/cli/ticket.test.ts test/s6-keeper.test.ts test/s8-groups.test.ts test/cli/abandon.test.ts test/cli/old-names.test.ts test/cli/old-hosted.test.ts test/group-extensions.test.ts test/s3-finish-wake.test.ts` | 0 | 207 pass |
| `node --test 'test/job/*.test.ts' 'test/runtime/*.test.ts' test/hook/wake.test.ts` | 0 | 722 pass |
| `node --test test/job/criteria-runs.test.ts test/registry.test.ts test/structure.test.ts test/help.test.ts test/config.test.ts test/references.test.ts test/plant.test.ts` | 1 | 174 pass, 1 fail: the basename test, see Deviations 1 |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings .` | 0 | 429 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

After the first gate (Decision 15), with the fix of Decision 15 (a) only, on 2026-12-05:

| Command | Exit | Tests |
|---|---|---|
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-159.gate` (main session, before the fix) | 1 | product 2933 of 2934 (Decision 15 (b)); `test-seat-check.mjs` F10 failed (Decision 15 (a)) |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 299 pass, 0 fail |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings .` | 0 | 429 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

Before the fix, the gate's run of `adrian-rebuild/tools/test-seat-check.mjs` failed at `:3022`, "F10: a literal the
module copies from another file stands on the line its comment cites there": actual `['BOOT_ID_FILE cites
src/platform/linux.ts:730', 'DAILY_STAMP cites src/runtime/sweeping.ts:74']`, expected `[]` (quoted from Decision 15).
The full gate is the main session's to run again (D-161 (a)); its structure test still fails while
`src/commands/criteria.ts` exists (Decision 15 (b), Decision 16).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-159.fails` → exit 0: at HEAD, 24 of
the 405 tests of the new and changed files fail, each a test this ticket adds or changes, and every other one passes.
The main session's run after fix round 1: exit 0, 27 of 408 fail at HEAD (the 24 and fix round 1's three new tests).
Before any code changed, `node --test test/job/criteria-runs.test.ts` failed all six runner tests for the expected
reason, a done job's record with no run:

```
AssertionError [ERR_ASSERTION]: {"version":1,"id":"2026-12-05-commit-f8a142ec","state":"done", … "ticket":"spec/features/active/F002-checked/ticket.md","criteria":[{"id":"AC-1","kind":"judgment","text":"It reads well."},{"id":"AC-10","kind":"check","text":"echo tenth; exit 3"},{"id":"AC-2","kind":"check","text":"git rev-parse HEAD; pwd"}],"criteriaCommit":"591ec134…"}
    actual: 0,
    expected: 1,
```

The fails-before run names the others: the steer text, the `gateCommand` reader and its migrate line, the record's
field, validator and writer, the pending run of `finalizeJob`, the sweep's three cases, the `show` block, the new
test knob, the renamed `endedJobEnvironment`, the T-20 (4) count, and the limits field list of `test/s3-finish-wake.test.ts`.

The main session's run after Decision 15 (a), `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-159.fails` → exit 0: "test/cli/migrate.test.ts, test/cli/show.test.ts,
test/cli/sweep.test.ts, test/config.test.ts, test/job/finalize.test.ts, test/job/record.test.ts,
test/project/limits.test.ts, test/runtime/wrapper.test.ts, test/s3-finish-wake.test.ts, test/structure.test.ts,
test/job/criteria-runs.test.ts fail at HEAD (exit 1)"; tests 405, pass 381, fail 24, as the implementer's run.

## Deviations

1. **A stray file I could not delete.** I first wrote the command module as `src/commands/criteria.ts`, whose basename
   repeats the tracked `src/job/criteria.ts`, and moved it to `src/commands/criteria-run.ts`; the permission mode
   denied `rm` of the untracked original, so it holds `export {};` and makes "runtime remains dependency-free and
   TypeScript basenames stay unambiguous" fail. Adrian removed it on 2026-12-05 (Decision 16); nothing imported it.
2. **The record's run holds `runner` and an optional `copiedFrom`** beyond Decision 8's list: Decision 9 needs the
   runner's scope, its start count and the time of its last start, chosen before the start so the sweep finds a lost
   one; Decision 2's finality across a continuation needs to say whose run a copy is (and R-069 must not count it
   twice).
3. **A run with a missing gate has no `AC-gate` result** but the run's `reason` (`AC-gate not run: <file> sets no
   gateCommand; …`), so the results keep Decision 8's shape; a failed ID makes the run `failed` with that reason beside
   it, since a failure is final for the tip.
4. **`startInScope` takes `ran`** (`src/platform/platform.ts`): a check that exits non-zero at once ends before the
   start's poll sees it run, which the exit code cannot tell from a failed `systemd-run`; the criterion's shell makes a
   mark file (`<ID>.ran`) before it becomes `sh -c <command>`, and only that mark makes such an end a result.
5. **A test knob, `LIMEN_CRITERIA_MINUTE_MS`** (`src/config.ts`), so the timeout test waits a second, not a minute
   (T-31 (4)); `test/config.test.ts`'s inventory lists it.
6. **`groupAdvanceEnvironment` is `endedJobEnvironment`**, since the runner starts from a job's end as group advance
   does (T-25 (2)); `src/job/group-cabinet.ts` and `test/config.test.ts` follow.
7. **Files beyond the ticket's first list** (Change 9 added `adrian-rebuild/tools/seat-check.mjs` after the first
   gate, Decision 15 (a)): `test/structure.test.ts` (`writeCriteriaRun` in the T-04 walk's transitions, the
   T-20 (4) count 10), `test/s3-finish-wake.test.ts` (the limits field list), `test/config.test.ts`, the four
   context-message goldens of `test/runtime/context-message/`, `docs/commands.md`.
8. **`templates/manual.md`** keeps "Raw output and the live diff inform review."; only the false clause about no check
   registry left.

## Unmeasured

- `unmeasured` M-06: the runs' `startedAt` and `endedAt` are the "checks" part of the lead time, which `limen stats`
  counts from R-076.
- `unmeasured` M-11: a failed run is a round only from R-069.
- `unmeasured` M-01, M-13: the worker's context message lost one sentence and the coordinator's manual one clause.
- Seat step 6.5 (`## Deployment`): a scope's end on the real systemd reaching a `setsid` child of a check, the real
  user manager's `is-active` of a collected run scope, and `limen show` on a scratch project's job.

## Open points

1. The wake still comes at `done`, before the run ends, and the review spawn does not wait for a pass: R-162.
2. `limen status` names no run; only `limen show` does (Decision 10 asks no more).
3. The 30-minute default and the tail's 20 lines and 4 KiB are code constants for R-160's registry of limits.
4. A run's worktree and install cost CPU beside the next job (Risk); the start queue's load gate does not hold a run.
5. The stray `src/commands/criteria.ts` (Deviations 1): Adrian removed it on 2026-12-05 (Decision 16, D-222 (1)); the
   gates after it passed (below, Main session).
7. Review round 2, note 3: after a second loss, a removal that keeps failing (a workspace repository that no longer
   exists makes `git worktree prune` fail) keeps the run `pending`, named by every sweep, so Decision 9's `not run` is
   never reached there. Rejected as a fix: the failure is visible (T-01), and a recorded run with a leftover worktree
   is what fix 3 removes.
8. Review round 2, note 5: three comments cite "review round 1 note N" without the ticket's ID
   (`src/job/criteria-runs.ts`, twice, and `src/job/finalize.ts`), so they do not resolve where they stand (T-30); no
   ticket rewrites those lines, so the next ticket that changes either file adds "R-159".
6. The fix of `seat-check.mjs`'s two citations is a night default (Decision 15) for Adrian to confirm in the morning.

## Fix round 1

Decision 17 (review round 1, `review.md`), on 2026-12-05, by a fresh `rebuild-implementer`. Fixes 3, 5 and 6 change a
mechanism: their tests came first and failed for the expected reason with the code unchanged (below). Fixes 1, 2 and 4
change a comment, a text and a test.

1. **Note 1** (`src/job/record.ts`): the comment reads "The marker of a landed job: the commit …" again; the line is
   the same as at `HEAD`.
2. **Note 2** (`docs/jobs.md` → Criteria runs): "A run that passed or failed is final for its tip: …; a `not run` run,
   with results or without, is made again by the next `done` at that tip." The header comment of
   `src/job/criteria-runs.ts` and the comment of `dueRun` said "has results" too; both now say "passed or failed".
3. **Note 3** (`src/job/criteria-runs.ts`): at a runner's second loss, `recoverRun` removes the run's worktree
   `.criteria-<id>` and its TMPDIR `.criteria-<id>.tmp` (`removePlace`, under the worktree lock) and only then records
   `not run`. A failed move, `git worktree prune` or removal of the temporary folder throws (the moved folder's own
   deletion stays best-effort in `removeTrash`, so it may wait as `.pruned-*` for a prune), so the sweep names the failure and leaves the run `pending` for its next run,
   never a recorded run with a leftover. `removePlace` now takes the job folder and accepts a worktree already gone; the
   step it shares with `makePlace` is `moveWorktreeAside`. `docs/jobs.md` says the sweep removes them. Test:
   `test/cli/sweep.test.ts` "a criteria run recorded not run after its runner's second loss leaves neither its
   worktree nor its temporary folder".
4. **Note 4** (`test/cli/sweep.test.ts`): the test "a pending criteria run whose runner was started less than a minute
   ago is left to it" also asserts the run before the sweep, `[["pending", "limen-run-0badc0de.scope", 1]]`, beside the
   unchanged record, so it fails when no run was written. It changes a test and no mechanism, so it passes before and
   after the fix.
5. **Note 5** (`src/job/finalize.ts`): `finalizeJob` gets the run from `dueEnd`, which calls `dueRun` only when the end
   is `done` in the record as the finisher first read it, after the read-only check. A `failed` or `stopped` end now
   reads no tip. The transition writes the side failures of those reads only when the end it finds under the lock is
   `done`, so a question recorded after the first read drops them with the run. Test: `test/job/finalize.test.ts`
   "only a done end of a worker on a ticket reads its tip: a failed or stopped end whose branch git cannot read writes no
   side failure of a criteria run". Its `done` end shows that the tip cannot be read.
6. **Note 7** (`src/job/criteria-runs.ts`): `dueRun` reads the parent's runs through `parentRuns`. A parent record that
   cannot be read gives no runs and the side failure `criteria run`: "the record of the parent job <id> could not be
   read, so the run is made anew: <error>". The job's own run is then written `pending`. Test:
   `test/job/finalize.test.ts` "a worker's done end on a ticket whose parent's record cannot be read writes a pending
   run of its own and names the parent in a side failure".

### Failing before the fix

With the tests written and the code unchanged:

`node --test --test-name-pattern="only a done end of a worker on a ticket reads its tip|parent's record cannot be read"
test/job/finalize.test.ts` → exit 1, tests 2, pass 0, fail 2:

```
✖ only a done end of a worker on a ticket reads its tip: a failed or stopped end whose branch git cannot read writes no side failure of a criteria run
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: [ [ 'done', 1 ], [ 'failed', 1 ], [ 'stopped', 1 ] ],
    expected: [ [ 'done', 1 ], [ 'failed', 0 ], [ 'stopped', 0 ] ],
✖ a worker's done end on a ticket whose parent's record cannot be read writes a pending run of its own and names the parent in a side failure
  AssertionError [ERR_ASSERTION]: ["<tmp>/project/.limen/jobs/2026-12-05-worker-0badf00d/record.json: expected JSON, got \"{ damaged\\n\""]
    actual: { runs: [], failures: [ false ] },
    expected: { runs: [ [Array] ], failures: [ true ] },
```

`node --test --test-name-pattern="leaves neither its worktree nor its temporary folder|started less than a minute ago
is left to it" test/cli/sweep.test.ts` → exit 1, tests 2, pass 1 (the grace test of fix 4), fail 1:

```
✖ a criteria run recorded not run after its runner's second loss leaves neither its worktree nor its temporary folder
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    actual: { status: 0, outcome: 'not run', left: [ true, true, true ] },
    expected: { status: 0, outcome: 'not run', left: [ false, false, false ] },
```

### Proof after the fix

All from the repository root, on 2026-12-05 (D-161 (a): the full gate is the main session's).

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/criteria-runs.test.ts` (AC-1) | 0 | 6 pass, 0 fail |
| `node --test` of AC-1's file and AC-2's seven files | 0 | 288 pass, 0 fail (AC-2's 279 and the 3 new) |
| `node --test 'test/job/*.test.ts' 'test/runtime/*.test.ts' test/structure.test.ts test/cli/stop.test.ts test/cli/continue.test.ts test/s3-finish-wake.test.ts test/hook/wake.test.ts test/cli/ask.test.ts` | 0 | 884 pass, 0 fail |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings .` | 0 | 428 files |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

The run of 884 started before two new helpers got their final names (`moveWorktreeAside`, `runningTicketWorker`, so
that no other file defines the same name); the AC-1 and AC-2 run, `tsc` and Biome ran after that.

### Deviations in fix round 1

1. `dueRun` takes a third parameter, `failures`, the side failures of its reads, and `finalizeJob` asks for it through
   the new `dueEnd`. In the transition's `set`, the `done` it computes once also decides the reviewer's `review`, the
   same condition as before.
2. Fix 5 goes one case further than "failed or stopped": a `done` end whose record already holds a question when the
   finisher first reads it ends `needs-decision`, so it reads no tip either.
3. Beyond the sentence of note 2, `docs/jobs.md` names the behaviour of fixes 3 and 6: the sweep removes the worktree
   and the TMPDIR at a second loss, and a continuation whose parent's record cannot be read makes its own run and names
   the parent in a side failure.

## Main session

- After fix round 1: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-159.gate` → exit 0,
  product 2937 of 2937, tools 722 of 722; `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-159.fails` → exit 0 (27 of 408 fail at HEAD); `review-guard.mjs compare --git` →
  within its limits.
- Review round 1 `PASS` (seven notes, six fixed in fix round 1, one rejected), round 2 `PASS` (five notes: two fixed
  here in `outcome.md`, one rejected and one placed in Open points 7–8, one confirming); `review.md`.
