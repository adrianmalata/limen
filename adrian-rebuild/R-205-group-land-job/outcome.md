<!-- PL: Wynik ticketu R-205: `limen group land <id grupy>` tworzy job roli `group-land` bez
silnika, gotowy (`done`) od razu, na gałęzi `limen/<id>` w czubku gałęzi zadania końcowego, bez worktree; jego koniec
zapisuje przebieg kryteriów jak każdy koniec `done`, recenzent biletu go znajduje, a scala go zwykłe `limen land`.
Rekord joba ma nowe opcjonalne pole `landsGroup`, run grupy pole `landJob`, ponowne wywołanie drukuje ten sam job i nic
nie pisze, a `group close` podaje job i jego stan. Runda 2 (Decision 5 i 6): każda odmowa `land` i `continue`, która
wskazałaby kontynuację joba lądowania (`REVIEW_FAILED`, `RUN_NOT_PASSED`, `BRANCH_CHANGES_BOARD`, linia `fix:` odmowy
`TICKET_CHECK_FAILED`, `REVIEW_GIVEN`, `JOB_NO_WORKTREE`), wskazuje zamiast niej nowego workera biletu (`limen spawn
worker FNNN`, z instrukcją w `--note`), który przejmuje gałąź joba. Runda 3 (Decision 7 i 8): `group close` czyta
linię joba lądowania przed zapisem i przy rekordzie, którego odczyt odmawia (`BAD_DATA`, `NOT_MIGRATED`), podaje kod
odczytu i kończy się sukcesem; notka `RUN_NOT_PASSED` mieści się w limicie 120 słów, a gdy ID się nie mieszczą, podaje
ile ich zostało i `limen show <job>`. Bramka sesji głównej po rundzie 3 zielona (3901/3901, narzędzia 840/840),
`fails-before.mjs` exit 0 (39 ze 111 przy HEAD), recenzja PASS w rundzie 3. Stan: zamknięty. -->

# R-205 outcome

## What was done

- Change 1 (`src/runtime/roles.ts`): the role `group-land`, module `group`, from a `NO_ENGINE` entry: no tools, no
  skills, `readOnly: false`, `engine: false`; no template. `JobRole` gains the optional `engine?: false`, and
  `ENGINE_ROLES` is the table less such roles. `resolvePreamble` refuses a role no engine runs with a new code,
  `ROLE_NO_ENGINE` (usage, exit 2, for spawn's first word; refused, exit 1, for a continued parent's record), so no
  spawn or continue starts an engine for it; `ROLE_UNKNOWN`'s list names `ENGINE_ROLES`, so its text is unchanged.
- Change 2 (`src/job/group-land.ts`, new; `src/commands/group.ts`; `src/registry.ts`): `limen group land [<group>]`,
  `change`, `public`, object `group`, `ids: ["job"]`, an `operationHandler` on the T-38 runner.
  - Validate, in this order: `leadGroup` (now exported from `src/job/group-control.ts`; `GROUP_LEAD_ONLY` for a
    member, and `SELECTED_GROUP`'s codes); the run, held; `view.jobs` (`NOT_MIGRATED` before any write); a run that
    records `landJob` is printed again with no apply; a done record whose `landsGroup` names the run while the run
    lacks `landJob` (a land whose last step failed) is recorded by apply; `GROUP_NOT_FINISHED` (no `finishedAt`; also a
    run stopped before it finished, `next` null; while rounds run, `next` is `limen group status <id>`);
    `GROUP_CLOSED` (the code `memberSlotProblem` uses for a closed run, `next` null); `GROUP_NO_FINAL` (no `final`
    round, naming the run's rounds as `a → b`; a final job that is not done with a branch and a base; or whose branch
    is gone; `next` `limen group status <id>`); the final job's tip, held; the ticket `${feature}/ticket.md`'s criteria
    from the published copy (`copiedCriteria`: `TICKET_NOT_PUBLISHED`, `TICKET_CHECK_FAILED`, `ACCEPTANCE_INVALID`);
    the label `jobLabel({ role: "group-land", ticket, title })`; the spawner line.
  - Apply: under the group's launch lock, then the jobs lock (a group spawn's lock order, so `group close`, which
    writes `run.json` under the launch lock, cannot write over `landJob`): `newJobId`, `createJob` (no worktree, no
    route, no context message, `base` the final job's, the ticket's criteria, `landsGroup` the run's id, `group`
    null), `createBranchOnce(limen/<id>, final tip)`, `finalizeJob(done)`, which writes the criteria run `pending`
    and starts its runner; a failure of the branch or the done end ends the job `failed`, kind `launch`
    (`cleanedUp`); then `run.json`'s `landJob` under the cabinet lock, the last step.
  - Output: `land job <id> of group <feature> (<run>) is done on limen/<id> at <tip12>; review that tip, then limen
    land <id> merges it`; `next` the review of the tip, from `tipReview` (now exported from
    `src/job/land-conditions.ts`, whose `reviewOfTip` calls it): `limen spawn reviewer FNNN --head <tip>`.
- Change 3 (`src/job/spawning.ts`): `ticketWork` takes the newest finished job with unlanded work of a role of
  `TICKET_WORK_ROLES` (`worker`, `group-land`), so a ticket's reviewer reviews the land job's branch at its tip, and a
  ticket's worker takes it over as a repair (Deviation 2). Land needed no change: the land job has `group` null.
- Change 4 (`src/job/group-control.ts`): `closeGroup` prints `land job <id> of the final result: <state>` (`landed in
  <sha12>` once landed, `no record in .limen/jobs/` when gone) before its last line, when the run records `landJob`.
- Change 5: `src/job/record.ts`: optional `landsGroup` (type, `RECORD_FIELDS`, write-once `Fields` list, `createRecord`'s
  facts, validator `landsGroupField` with `GROUP_ID`, the group id form now defined here once); `src/job/creation.ts`:
  `NewJob.context`, `worktree` and `engine` optional, `landsGroup` passed to the record, no `context.md` written when
  the job has none; `src/job/group-cabinet.ts`: optional `GroupRun.landJob`, which `readRun` refuses with
  `GROUP_RECORD` unless it is a job id, `readRun` uses `GROUP_ID`, and `finalJob(run)`, which `groupResult`
  (`src/job/group-rounds.ts`) now calls too.
- Change 6: `docs/groups.md` (`:103`'s "not built yet" paragraph becomes a `## Land` section; the mistake-guard list
  names `group land`); `docs/commands.md` (Team groups: the command, its refusals and its rerun; the generated help
  line); see Deviation 6 for `docs/jobs.md`.
- Change 7 (tests), `test/cli/group.test.ts`, on a fixture of a finished one-team run whose `final` round's job is done
  on its own branch with one commit: the success test (record, branch, run's `landJob`, final line); no engine ran it
  (transitions `starting → done`, no route, no `context.md`); its commits counted; `NO_REVIEW` on land, with a passed
  run, and a land that merges and closes F001 after `landable`; a ticket's reviewer and worker spawn take the land
  job's branch; `JOB_NO_WORKTREE` for its continue; the rerun (snapshot identical); the rerun after a failed last
  step; `GROUP_NOT_FINISHED`, `GROUP_CLOSED`, two `GROUP_NO_FINAL`, `GROUP_LEAD_ONLY`, `MODULE_OFF`, `GROUP_RECORD`,
  each comparing the snapshot; the D-079 fixture (an old run and an old record read with neither field); `limen group
  close` naming the land job. Also: `test/runtime/roles.test.ts` (`ENGINE_ROLES` for the template and E-5 tests, the
  `group-land` entry, `ROLE_NO_ENGINE`), `test/project/modules.test.ts` and `test/runtime/engine.test.ts`
  (`ENGINE_ROLES`), `test/help.test.ts` (the help lines), `test/registry.test.ts` (`ids` of `group land`; the lists
  without a test lose `GROUP_CLOSED`, `GROUP_RECORD`, `JOB_NO_WORKTREE` and `group close`).

### Round 2 (`ticket.md` → Decision 5)

- `src/job/land-conditions.ts`: `failedRefusal`, for a FAIL at the tip, asks `takeOver` first: when the newest writing
  record on the branch is of a role no engine runs (`jobRole(role)?.engine === false`, the role table's mark of
  `group-land`), the repair is a new worker of its ticket, and `takenOverRefusal` builds the refusal:
  - review filed on main: the text says no engine runs the job, so no continuation of it fixes the blocking findings,
    filed as `main:<path>`, and a new worker of ticket FNNN takes over its branch and fixes them, then a review of the
    new tip; `next` is `limen spawn worker FNNN`;
  - review not filed yet: `next` stays `limen show <review> --result`, and the text names the worker spawn after it,
    "once they are filed on main", since a worker's spawn refuses `FINDINGS_NOT_FILED` until then (R-183 Decision (2)).
  - A writing job that an engine runs keeps the continuation, so every earlier `REVIEW_FAILED` text and `next` is
    unchanged (`test/cli/land-refusals.test.ts`, `test/job/land-conditions.test.ts` pass as they were).
  - `tipReview`'s body becomes `ticketSpawn("reviewer", record, ["--head", tip])`, and the worker's spawn uses the same
    `ticketSpawn`, so both are built by one function, with the ticket's number and the record's `--repo`.
- Docs: `docs/commands.md` (Conditions: `REVIEW_FAILED`'s `next` for a job no engine runs) and `docs/groups.md`
  (`## Land`: the worker spawn that `REVIEW_FAILED` names, and that its task names the filed review).
- Tests (`test/cli/group.test.ts`, a FAIL reviewer of F001 at the land job's tip written as its end writes it,
  `reviewToFile`, filed with its file committed on main as Limen's filing commits it, or pending):
  - `REVIEW_FAILED: land of a group's land job whose filed review failed its tip exits 1, names the worker spawn that
    takes over its branch in next, and leaves the snapshot identical`: the code, `next` `limen spawn worker F001`, the
    whole text, the snapshot, and that `next`, run as given (`shellWords`), starts a worker on `limen/<land job>`;
  - `the worker spawn that land's refusal of a filed FAIL of a group's land job names gets the filed review in its task`;
  - `REVIEW_FAILED: land of a group's land job whose review failed its tip before its filing exits 1, names its result in
    next and the worker spawn after it, and leaves the snapshot identical`.
- Does the worker's task name the FAIL review's filed findings (R-183) as a continuation's does? Yes. The worker spawn
  by the ticket's number takes over the land job's branch (`ticketWork`, Change 3), and `spawnFindings` gives it
  `priorFindings(…, "repair")` for that branch, the ticket's newest review with a verdict on it: its task ends with
  `## Prior findings` and `main:<path>` of the filed FAIL. A continuation gets the same reference on a line `Prior
  findings: main:<path>` before the coordinator's instruction (`findingsLine`). The second test above checks it.

### Round 2 (`ticket.md` → Decision 6)

Every refusal of land and continue whose `next` or text names a continuation of a job no engine runs now names the
ticket's worker spawn in its place, through `takeOver`. Besides the two refusals the Decision names, reading land's path
found two more that name the landed job's continuation, `BRANCH_CHANGES_BOARD` and the fix line of
`TICKET_CHECK_FAILED`; the Decision's "every" covers them, so they changed too (Deviation 11).

- `src/job/land-conditions.ts`:
  - `takeOver(record, flags = [])` is exported and takes the spawn's flags; `repairCommand(id, record, instruction)`
    gives the continuation `limen continue <id> "<instruction>"`, or for a job no engine runs the worker spawn with the
    instruction as its lead, `limen spawn worker FNNN --note "<instruction>"` (T-07: a continuation's task is its
    instruction, a spawn's lead is its `--note`); `noContinuation(id)` is the one wording of "no engine runs job <id>,
    so no continuation of it".
  - `RUN_NOT_PASSED` (`runRefusal`): a failed run's `next` is `repairCommand` with the instruction `failedRunText`
    builds from the failed IDs; the text before the run's lines, and the rerun sentence of a run not run, of none at the
    tip and of a job that ended not done, come from `runRepair`, which names the continuation as before or, for a job no
    engine runs, the new worker of the ticket that takes over the branch. Their `next`s (`limen show <id>`, the land
    again) do not change.
  - `takenOverRefusal` takes the code, the head, the review and `{ writer, branch, worker }`, so land's `REVIEW_FAILED`
    and continue's `REVIEW_GIVEN` give the same two forms (filed: `next` the worker spawn; not filed: `next` `limen show
    <review> --result` and the spawn named after the filing).
- `src/job/continuation.ts`: `JOB_NO_WORKTREE` (`noWorktree`) for a record of a role no engine runs says why no
  continuation starts and that a new worker of ticket FNNN takes over its branch, with `next` `limen spawn worker FNNN`
  (before, `null`); a record of any other role keeps the old text and `null`. `REVIEW_GIVEN` (`reviewGiven`) after a FAIL
  of a job no engine runs gives `takenOverRefusal`'s refusal; after a PASS, and for any other reviewed job, it is
  unchanged.
- `src/job/landing.ts`: `BRANCH_CHANGES_BOARD`'s `next` is `repairCommand(id, record, "Restore spec/build.md as it was
  at your base")`; the strict ticket check gets `branchFix(id, record)`, the land job's worker spawn with the
  instruction as `--note`, or the continuation as before.
- `src/spec/ticket-check.ts`: `landTicketCheck`'s last parameter is a `BranchFix`, the command of a fix line given its
  instruction, in place of the job's id; `continuationFix(job)` builds the old line `limen continue <job>
  "<instruction>"`, which `limen ticket check` and land for every other job still print byte for byte. Both fix lines
  (`Fix the tickets limen ticket check names`, and the duplicate number's `Move FNNN to FMMM: …`) go through it.
- Docs: `docs/commands.md` (`REVIEW_GIVEN`, `BRANCH_CHANGES_BOARD`, `TICKET_CHECK_FAILED`'s fix line, `RUN_NOT_PASSED`
  for a job no engine runs), `docs/jobs.md` (the board and the ticket check on land), `docs/groups.md` (`## Land`: every
  refusal of land and continue that would name the land job's continuation names the worker spawn, and how each gives
  its instruction).
- Tests (`test/cli/group.test.ts`); each refusal's `next`, or the fix line, is run as given and starts a worker on
  `limen/<land job>`, except the two whose `next` stays a read:
  - `JOB_NO_WORKTREE: continue of a group's land job exits 1, names the worker spawn that takes over its branch in next,
    and leaves the snapshot identical` (round 1's test of this code, which asserted the code alone, now asserts the
    whole outcome, the text and the worker);
  - `RUN_NOT_PASSED: land of a group's land job whose run at its tip failed exits 1, names the worker spawn with the
    failed IDs as its note in next, and leaves the snapshot identical`;
  - `RUN_NOT_PASSED: land of a group's land job whose run at its tip is not run exits 1, names the worker spawn that ends
    done at its tip, and leaves the snapshot identical` (`next` stays `limen show <id>`);
  - `REVIEW_GIVEN: continue of the reviewer whose filed FAIL failed a group's land job's tip exits 1, names the worker
    spawn that takes over its branch in next, and leaves the snapshot identical`;
  - `REVIEW_GIVEN: continue of the reviewer whose FAIL of a group's land job's tip is not filed yet exits 1, names its
    result in next and the worker spawn after it, and leaves the snapshot identical` (`next` stays the result);
  - `BRANCH_CHANGES_BOARD: land of a group's land job whose branch changes spec/build.md exits 1, names the worker spawn
    that restores it in next, and leaves the snapshot identical`;
  - `TICKET_CHECK_FAILED: land of a group's land job whose branch adds a failing ticket exits 1, names the worker spawn
    that fixes it on its fix line, and leaves the snapshot identical`.
  - Fixtures: `finishedRun` and `landedGroup` take files for the final job's one commit; Decision 5's helpers became
    `landJobReview` (a PASS or a FAIL, filed or pending), `settledRefusal` (any command after the land job's run let go
    of its folder) and `startedBy` (a command line run as given); Decision 5's three tests use them unchanged in what
    they assert.

### Round 3 (`ticket.md` → Decisions 7 and 8)

- Decision 7, `src/job/group-control.ts`: `closeGroup` reads the land job's line under the launch lock before it writes
  `run.json` closed, so no failure after the write comes from that line. `landJobLine` gives a record that the read
  refuses, a `LimenError` (`BAD_DATA` for a damaged record, `NOT_MIGRATED` for an older Limen's folder), as `land job
  <id> of the final result: its record in .limen/jobs/ cannot be read (<code>)`, beside the states it gave before
  (`<state>`, `landed in <sha12>`, `no record in .limen/jobs/`); the close goes on and exits 0. Any other error (the file
  system failing to open the file) is no reading of the record and still propagates, now before the write (Deviation
  15).
- Decision 8, `src/job/criteria-output.ts`: `failedRunNote(run, criteria, show)` gives the failed run's instruction as
  a spawn's `--note`, at most `note-words` (120) words, counted as spawn's `leadSection` counts them: every failed ID
  with its end while they fit, else as many as fit, then `and <n> more IDs that <show> lists`. With no ID shown the note
  holds 19 words, so it always fits. `failedRunText`'s instruction is built by the same two helpers (`failedEnds`,
  `runInstruction`), its text byte for byte as before.
- `src/job/land-conditions.ts`: `repairCommand(id, record, instruction, note = instruction)`: the continuation keeps the
  whole instruction, the worker spawn of a job no engine runs takes `note`; `runRefusal` passes `failedRunNote(run,
  record.criteria, limen show <id>)` for a failed run. `BRANCH_CHANGES_BOARD`'s short instruction passes no note and is
  unchanged.
- Docs: `docs/groups.md` (`## Land`: the note's 120 words and what a cut note names; the close paragraph: the reading's
  code and that the land job never holds the close back) and `docs/commands.md` (`RUN_NOT_PASSED` for a job no engine
  runs; `group close`'s land job line).
- Tests (`test/cli/group.test.ts`):
  - `RUN_NOT_PASSED: land of a group's land job whose run at its tip failed more IDs than a note holds exits 1, names in
    next's note as many as fit, how many more failed and limen show, which starts a worker on its branch, and leaves the
    snapshot identical`: 45 failed IDs of 3 words each; the note names `AC-1 exit 1` to `AC-33 exit 1`, `and 12 more IDs
    that limen show <id> lists`, 119 words; that `next`, run as given, starts a worker on `limen/<land job>`;
  - `limen group close: a run whose land job's record is damaged closes, exits 0 and names that job with the reading's
    code`: the land job's `record.json` written as no JSON after its run let go of its folder; close exits 0, prints
    `land job <id> of the final result: its record in .limen/jobs/ cannot be read (BAD_DATA)` and the run reads closed.

## Proof

Run from the repository root at the working tree of this run (exit codes as the harness reported them; `node --test`
exits 0 only with no failed test):

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/cli/group.test.ts` | 0 | 47 / 47 pass |
| AC-2 `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/job/criteria-runs.test.ts` | 0 | 104 / 104 pass |
| AC-3 `node --test test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts` | 0 | 60 / 60 pass |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings src/registry.ts src/runtime/roles.ts src/job test/cli src/commands/group.ts` | 0 | 76 files, no fixes |
| `npx biome check --error-on-warnings test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts test/runtime/engine.test.ts test/project/modules.test.ts src/commands/group.ts` | 0 | 6 files, no fixes |
| AC-6 `git grep -n "not built yet" -- docs/groups.md` | no match, no output | `docs/groups.md:103` at `3972b42d` |
| `node --test test/project/modules.test.ts test/runtime/engine.test.ts` | 0 | 21 / 21 pass |
| `node --test test/job/finalize.test.ts test/job/group-cabinet.test.ts test/job/group-control.test.ts test/job/group-rounds.test.ts test/job/record.test.ts test/job/land-conditions.test.ts test/job/creation.test.ts test/job/spawning.test.ts test/structure.test.ts test/operation.test.ts` | 0 | 278 / 278 pass |
| `node --test test/s8-groups.test.ts test/references.test.ts test/templates.test.ts test/group-extensions.test.ts` | 0 | 31 / 31 pass |
| `node --test test/cli/spawn.test.ts test/cli/continue.test.ts` | 0 | 186 / 186 pass |
| `node --test test/cli/group.test.ts test/job/record.test.ts` (after the last change of `src/job/record.ts`) | 0 | 133 / 133 pass |
| `node --test test/references.test.ts test/structure.test.ts` (final state) | 0 | 88 / 88 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

The full gate was not run by the implementer (D-161 (a)).

### Round 2

Run from the repository root at the working tree of round 2:

| Command | Exit | Tests |
|---|---|---|
| `node --test --test-name-pattern="REVIEW_FAILED: land of a group's land job\|the worker spawn that land's refusal" test/cli/group.test.ts` | 0 | 3 / 3 pass |
| AC-1 `node --test test/cli/group.test.ts` | 0 | 50 / 50 pass |
| AC-2 `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/job/criteria-runs.test.ts` | 0 | 104 / 104 pass |
| AC-3 and the scans: `node --test test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts test/job/land-conditions.test.ts test/structure.test.ts test/references.test.ts` | 0 | 175 / 175 pass |
| Readers of land's conditions: `node --test test/job/wake-text.test.ts test/cli/show.test.ts test/spec/ticket-outcome.test.ts test/job/landing.test.ts` | 0 | 80 / 80 pass |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings src/registry.ts src/runtime/roles.ts src/job test/cli src/commands/group.ts` | 0 | 76 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

The full gate was not run by the implementer (D-161 (a)).

### Round 2 (Decision 6)

Run from the repository root at the working tree after Decision 6's change (`node --test` exits 0 only with no failed
test; each count is the run's own `ℹ tests` and `ℹ pass` lines):

| Command | Exit | Tests |
|---|---|---|
| `node --test --test-name-pattern="JOB_NO_WORKTREE: continue of a group's land job\|REVIEW_FAILED: land of a group's land job\|the worker spawn that land's refusal\|RUN_NOT_PASSED: land of a group's land job\|REVIEW_GIVEN: continue of the reviewer\|BRANCH_CHANGES_BOARD: land of a group's land job\|TICKET_CHECK_FAILED: land of a group's land job" test/cli/group.test.ts` | 0 | 10 / 10 pass |
| AC-1 `node --test test/cli/group.test.ts` | 0 | 56 / 56 pass |
| AC-2 `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/job/criteria-runs.test.ts` | 0 | 104 / 104 pass |
| AC-3 and the scans: `node --test test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts test/job/land-conditions.test.ts test/structure.test.ts test/references.test.ts` | 0 | 175 / 175 pass |
| Continue, the ticket check and land: `node --test test/cli/continue.test.ts test/cli/ticket.test.ts test/job/landing.test.ts test/job/continuation.test.ts` | 0 | 172 / 172 pass |
| Readers of the changed modules: `node --test test/job/continuation.test.ts test/job/wake-text.test.ts test/cli/show.test.ts test/spec/ticket-outcome.test.ts test/spec/ticket-rules.test.ts` | 0 | 94 / 94 pass |
| Readers of the changed docs and the scans: `node --test test/help.test.ts test/spec/acceptance.test.ts test/cli/show.test.ts test/job/finalize.test.ts test/references.test.ts test/structure.test.ts test/limit-registry.test.ts` | 0 | 194 / 194 pass |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings src/registry.ts src/runtime/roles.ts src/job test/cli src/commands/group.ts src/spec/ticket-check.ts` | 0 | 77 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

The full gate was not run by the implementer (D-161 (a)).

### Round 3

Run from the repository root at the working tree after round 3's change (each `node --test` run's own `ℹ tests`,
`ℹ pass` and `ℹ fail` lines; it exits 0 only with no failed test):

| Command | Exit | Tests |
|---|---|---|
| `node --test --test-name-pattern="RUN_NOT_PASSED: land of a group's land job whose run at its tip failed more IDs\|limen group close: a run whose land job's record is damaged" test/cli/group.test.ts` | 0 | 2 / 2 pass |
| AC-1 `node --test test/cli/group.test.ts` | 0 | 58 / 58 pass |
| AC-2 `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/job/criteria-runs.test.ts` | 0 | 104 / 104 pass |
| AC-3 and the scans: `node --test test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts test/job/land-conditions.test.ts test/structure.test.ts test/references.test.ts test/limit-registry.test.ts` | 0 | 187 / 187 pass |
| Readers of the changed modules: `node --test test/job/group-control.test.ts test/s8-groups.test.ts test/cli/show.test.ts test/job/wake-text.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/job/landing.test.ts` | 0 | 268 / 268 pass |
| AC-4 `npx tsc --noEmit` | 0 | — |
| AC-5 `npx biome check --error-on-warnings src/registry.ts src/runtime/roles.ts src/job test/cli src/commands/group.ts src/spec/ticket-check.ts docs/groups.md docs/commands.md` | 0 | 77 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

The full gate was not run by the implementer (D-161 (a)).

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-205.fails`
→ exit 0 (the new and changed tests at `HEAD` `3972b42d`'s code); the failing tests and the totals, stack lines left
out:

```
✖ limen group land: a finished run gives a done group-land job on limen/<id> at its final job's tip, with landsGroup, no group and a criteria run there, and next reviews that tip
✖ a group's land job goes from starting to done with no route and no context message, so no engine ran it
✖ a group's land job records the final result's commit since its base, counted in its repository
✖ NO_REVIEW: land of a group's land job whose criteria run passed exits 1, names the review of its tip, and leaves the snapshot identical
✖ limen land: a group's land job with a PASS at its tip and a passed run merges the final result and closes its ticket
✖ a reviewer spawned by its ticket's number after group land reviews the land job's branch at its tip
✖ a worker spawned by its ticket's number after group land works on the land job's branch
✖ JOB_NO_WORKTREE: continue of a group's land job exits 1, starts no job, and leaves the snapshot identical
✖ limen group land run again on a run that records its land job exits 0 with the same job and review and leaves the snapshot identical
✖ group land run again after its last step failed records the land job it made in run.json and makes no second job
✖ GROUP_NOT_FINISHED: group land of a run whose last round has not ended exits 1, names group status, and leaves the snapshot identical
✖ GROUP_CLOSED: group land of a closed run exits 1 and leaves the snapshot identical
✖ GROUP_NO_FINAL: group land of a run with no final round exits 1, names its rounds, and leaves the snapshot identical
✖ GROUP_NO_FINAL: group land of a run whose final job ended failed exits 1, names that job, and leaves the snapshot identical
✖ GROUP_LEAD_ONLY: group land by a team member exits 1 and leaves the snapshot identical
✖ MODULE_OFF: group land with the group module off exits 1 and leaves the snapshot identical
✖ GROUP_RECORD: group land of a run whose landJob is no job id exits 1 and leaves the snapshot identical
✖ limen group close: a run that records its land job closes and names that job and its state
✖ T-19: limen --help outside every project prints the general help of Change 4, each module [off], and ends with the success line
✖ T-19: limen --help in a project whose limits file switches the group module on marks it [on] and every other module [off]
✖ T-19: limen --help in a project whose checkout switches the group module on while its published copy does not marks every module [off]
✖ T-19: limen --help in a project with no published copy marks every module [off], though its checkout switches one on, and exits 0
✖ A-084: the docs section of the public commands shows the modules header and every module [off]
✖ T-19: limen <group> --help prints the group's title and the lines of its public subcommands
✖ test/project/modules.test.ts
✖ D-022: an entry declares the ids keys of R-014 and no others
✖ test/runtime/engine.test.ts
✖ test/runtime/roles.test.ts
ℹ tests 100
ℹ pass 72
ℹ fail 28
fails-before: test/cli/group.test.ts, test/help.test.ts, test/project/modules.test.ts, test/registry.test.ts, test/runtime/engine.test.ts, test/runtime/roles.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

The three whole-file failures are the import of the new export `ENGINE_ROLES` from `src/runtime/roles.ts`
(`SyntaxError: … does not provide an export named 'ENGINE_ROLES'`); the help tests miss the `group land` line, and
`D-022` its `ids`.

The main session's gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-205.gate` → exit 0:
3890 of 3890 tests pass, and 840 of 840 of `adrian-rebuild/tools` (D-213).

After round 2 (Decisions 5 and 6), the main session's runs again: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-205.fails2` → exit 0, 37 of 109 tests of the same six files fail at `HEAD` `3972b42d`'s
code: the 28 above (the success line of `JOB_NO_WORKTREE`'s test now names the worker spawn) and the nine of round 2:

```
✖ REVIEW_FAILED: land of a group's land job whose filed review failed its tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical
✖ the worker spawn that land's refusal of a filed FAIL of a group's land job names gets the filed review in its task
✖ REVIEW_FAILED: land of a group's land job whose review failed its tip before its filing exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip failed exits 1, names the worker spawn with the failed IDs as its note in next, and leaves the snapshot identical
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip is not run exits 1, names the worker spawn that ends done at its tip, and leaves the snapshot identical
✖ REVIEW_GIVEN: continue of the reviewer whose filed FAIL failed a group's land job's tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical
✖ REVIEW_GIVEN: continue of the reviewer whose FAIL of a group's land job's tip is not filed yet exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical
✖ BRANCH_CHANGES_BOARD: land of a group's land job whose branch changes spec/build.md exits 1, names the worker spawn that restores it in next, and leaves the snapshot identical
✖ TICKET_CHECK_FAILED: land of a group's land job whose branch adds a failing ticket exits 1, names the worker spawn that fixes it on its fix line, and leaves the snapshot identical
ℹ tests 109
ℹ pass 72
ℹ fail 37
fails-before: exit 0
```

Each of these fails at `HEAD` already on `limen group land`'s absence; that each fails on the round's own mechanism is
the implementer's runs below, on the tree before each part of round 2. The main session's gate after round 2, `node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-205.gate2` → exit 0: 3899 of 3899 tests pass, and
840 of 840 of `adrian-rebuild/tools`.

After round 3 (Decisions 7 and 8): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-205.fails3` → exit 0, 39 of 111 tests of the six files fail at `HEAD`: the 37 above and
round 3's two:

```
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip failed more IDs than a note holds exits 1, names in next's note as many as fit, how many more failed and limen show, which starts a worker on its branch, and leaves the snapshot identical
✖ limen group close: a run whose land job's record is damaged closes, exits 0 and names that job with the reading's code
ℹ tests 111
ℹ pass 72
ℹ fail 39
fails-before: exit 0
```

The gate after round 3, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-205.gate3` → exit 0:
3901 of 3901 tests pass, and 840 of 840 of `adrian-rebuild/tools`.

The implementer's run. The new success test with `src/` at `HEAD` (`3972b42d`) and the new tests in place:

```
$ node --test --test-name-pattern="limen group land: a finished run gives" test/cli/group.test.ts
✖ limen group land: a finished run gives a done group-land job on limen/<id> at its final job's tip, with landsGroup, no group and a criteria run there, and next reviews that tip (1014.919759ms)
ℹ tests 1
ℹ pass 0
ℹ fail 1
  AssertionError [ERR_ASSERTION]: limen group: unknown command "land"
  group: several agents on one ticket
  …
  {"class":"usage","code":"UNKNOWN_COMMAND","next":"limen group --help"}
  2 !== 0
```

Two checks of mechanisms the command's absence does not cover, each made by undoing one change for one run and putting
it back:

- `TICKET_WORK_ROLES` set back to `["worker"]` (the filter at `HEAD`): the reviewer spawn test fails with
  `{"class":"refused","code":"NO_CANDIDATE","next":"limen status --ticket F001"}` and the worker spawn test with
  `{"class":"refused","code":"UNLANDED_WORK","next":"limen status"}`.
- `countedCommits` given no repository for a record with no worktree: the commit test fails with `actual: undefined,
  expected: [ "F001 the group's one result" ]` (at `HEAD` such a record's `commits` is `null`).

### Round 2

The three new tests with the new tests in place and `src/` as round 1 left it (the working tree before round 2's
change of `src/job/land-conditions.ts`), stack lines and the snapshot's data left out:

```
$ node --test --test-name-pattern="REVIEW_FAILED: land of a group's land job|the worker spawn that land's refusal" test/cli/group.test.ts
✖ REVIEW_FAILED: land of a group's land job whose filed review failed its tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical (2190.724854ms)
✖ the worker spawn that land's refusal of a filed FAIL of a group's land job names gets the filed review in its task (2173.236646ms)
✖ REVIEW_FAILED: land of a group's land job whose review failed its tip before its filing exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical (1929.296615ms)
ℹ tests 3
ℹ pass 0
ℹ fail 3

✖ REVIEW_FAILED: land of a group's land job whose filed review failed its tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical (2190.724854ms)
  Error: the final line names no job: parent record 2026-12-10-f001-the-demo-plant-has-group-la-aa11bc6d has no worktree path
  {"class":"refused","code":"JOB_NO_WORKTREE","next":null}

✖ the worker spawn that land's refusal of a filed FAIL of a group's land job names gets the filed review in its task (2173.236646ms)
  Error: the final line names no job: parent record 2026-12-10-f001-the-demo-plant-has-group-la-12c5ca2a has no worktree path
  {"class":"refused","code":"JOB_NO_WORKTREE","next":null}

✖ REVIEW_FAILED: land of a group's land job whose review failed its tip before its filing exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical (1929.296615ms)
  AssertionError [ERR_ASSERTION]: land refused: the newest review of limen/2026-12-10-f001-the-demo-plant-has-group-la-58c9b526, job 2026-12-10-review-9a8b7c6d, is a FAIL at db4a065a5fd6, and no land overrides a FAIL; read its blocking findings with limen show 2026-12-10-review-9a8b7c6d --result, fix them in a continuation of job 2026-12-10-f001-the-demo-plant-has-group-la-58c9b526, then review the new tip
  {"class":"refused","code":"REVIEW_FAILED","next":"limen show 2026-12-10-review-9a8b7c6d --result"}
```

The first two fail on the finding itself: the refusal's `next` was `limen continue <land job> 'Address the blocking
findings of review …'`, and that command, run as given, refused `JOB_NO_WORKTREE` with a null `next`. The third fails on
the text, which named a continuation of the land job.

### Round 2 (Decision 6)

The new and changed tests with `src/` and `docs/` as Decision 5 left them (the working tree before Decision 6's
change), stack lines left out. Decision 5's three tests, which the same pattern selects, run on the new helpers and pass:

```
$ node --test --test-name-pattern="JOB_NO_WORKTREE: continue of a group's land job|REVIEW_FAILED: land of a group's land job|the worker spawn that land's refusal|RUN_NOT_PASSED: land of a group's land job|REVIEW_GIVEN: continue of the reviewer|BRANCH_CHANGES_BOARD: land of a group's land job|TICKET_CHECK_FAILED: land of a group's land job" test/cli/group.test.ts
✖ JOB_NO_WORKTREE: continue of a group's land job exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical (2136.91651ms)
✔ REVIEW_FAILED: land of a group's land job whose filed review failed its tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical (3592.05102ms)
✔ the worker spawn that land's refusal of a filed FAIL of a group's land job names gets the filed review in its task (3685.38458ms)
✔ REVIEW_FAILED: land of a group's land job whose review failed its tip before its filing exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical (1896.629756ms)
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip failed exits 1, names the worker spawn with the failed IDs as its note in next, and leaves the snapshot identical (2214.306726ms)
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip is not run exits 1, names the worker spawn that ends done at its tip, and leaves the snapshot identical (1914.158704ms)
✖ REVIEW_GIVEN: continue of the reviewer whose filed FAIL failed a group's land job's tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical (2200.860694ms)
✖ REVIEW_GIVEN: continue of the reviewer whose FAIL of a group's land job's tip is not filed yet exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical (1802.635548ms)
✖ BRANCH_CHANGES_BOARD: land of a group's land job whose branch changes spec/build.md exits 1, names the worker spawn that restores it in next, and leaves the snapshot identical (2239.508566ms)
✖ TICKET_CHECK_FAILED: land of a group's land job whose branch adds a failing ticket exits 1, names the worker spawn that fixes it on its fix line, and leaves the snapshot identical (1931.302636ms)
ℹ tests 10
ℹ pass 3
ℹ fail 7

✖ JOB_NO_WORKTREE: continue of a group's land job exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical (2136.91651ms)
  Error: the final line names no job: limen: coding jobs, each in its own git worktree
  {"class":"ok","code":null,"next":null}
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip failed exits 1, names the worker spawn with the failed IDs as its note in next, and leaves the snapshot identical (2214.306726ms)
  Error: the final line names no job: parent record 2026-12-10-f001-the-demo-plant-has-group-la-0932f27f has no worktree path
  {"class":"refused","code":"JOB_NO_WORKTREE","next":null}
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip is not run exits 1, names the worker spawn that ends done at its tip, and leaves the snapshot identical (1914.158704ms)
  AssertionError [ERR_ASSERTION]: land refused: Limen's run of the criteria of job 2026-12-10-f001-the-demo-plant-has-group-la-87a758e9 at 10662b12421a, the commit this land merges, is not run, and land merges only a tip whose run passed; limen continue 2026-12-10-f001-the-demo-plant-has-group-la-87a758e9 "instruction" ends the job done at its tip, which Limen then runs:
  {"class":"refused","code":"RUN_NOT_PASSED","next":"limen show 2026-12-10-f001-the-demo-plant-has-group-la-87a758e9"}
✖ REVIEW_GIVEN: continue of the reviewer whose filed FAIL failed a group's land job's tip exits 1, names the worker spawn that takes over its branch in next, and leaves the snapshot identical (2200.860694ms)
  Error: the final line names no job: parent record 2026-12-10-f001-the-demo-plant-has-group-la-86771080 has no worktree path
  {"class":"refused","code":"JOB_NO_WORKTREE","next":null}
✖ REVIEW_GIVEN: continue of the reviewer whose FAIL of a group's land job's tip is not filed yet exits 1, names its result in next and the worker spawn after it, and leaves the snapshot identical (1802.635548ms)
  AssertionError [ERR_ASSERTION]: job 2026-12-10-review-9a8b7c6d is a reviewer that gave its verdict FAIL on 8c242b81d14a, and a continue would review the same candidate again and re-roll that verdict; continue job 2026-12-10-f001-the-demo-plant-has-group-la-34b17661, which it reviewed, with its findings
  {"class":"refused","code":"REVIEW_GIVEN","next":"limen continue 2026-12-10-f001-the-demo-plant-has-group-la-34b17661 'Address the blocking findings of review 2026-12-10-review-9a8b7c6d that limen show 2026-12-10-review-9a8b7c6d --result prints.'"}
✖ BRANCH_CHANGES_BOARD: land of a group's land job whose branch changes spec/build.md exits 1, names the worker spawn that restores it in next, and leaves the snapshot identical (2239.508566ms)
  Error: the final line names no job: parent record 2026-12-10-f001-the-demo-plant-has-group-la-2f5faf0c has no worktree path
  {"class":"refused","code":"JOB_NO_WORKTREE","next":null}
✖ TICKET_CHECK_FAILED: land of a group's land job whose branch adds a failing ticket exits 1, names the worker spawn that fixes it on its fix line, and leaves the snapshot identical (1931.302636ms)
  AssertionError [ERR_ASSERTION]: "limen continue 2026-12-10-f001-the-demo-plant-has-group-la-9f35e55e \"Fix the tickets limen ticket check names\"": a shell reads "\"" as a special character
```

Each fails on the finding: a `next` run as given (`RUN_NOT_PASSED` failed, `REVIEW_GIVEN` filed, `BRANCH_CHANGES_BOARD`)
was `limen continue <land job> …`, which refused `JOB_NO_WORKTREE` with a null `next`; `JOB_NO_WORKTREE`'s own `next` was
null, so the test ran a bare `limen`, which starts nothing; the text of a run not run, and `REVIEW_GIVEN` before the
filing, named a continuation of the land job; the fix line of `TICKET_CHECK_FAILED` named `limen continue <land job>
"…"`, which the test's shell reader refuses before it runs (a double-quoted word), and which would have refused
`JOB_NO_WORKTREE` as the others did.

### Round 3

The two new tests with `src/` and `docs/` as round 2 left them (the working tree before round 3's change), stack lines
left out:

```
$ node --test --test-name-pattern="RUN_NOT_PASSED: land of a group's land job whose run at its tip failed more IDs|limen group close: a run whose land job's record is damaged" test/cli/group.test.ts
✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip failed more IDs than a note holds exits 1, names in next's note as many as fit, how many more failed and limen show, which starts a worker on its branch, and leaves the snapshot identical (2226.885936ms)
✖ limen group close: a run whose land job's record is damaged closes, exits 0 and names that job with the reading's code (1837.322069ms)
ℹ tests 2
ℹ pass 0
ℹ fail 2

✖ RUN_NOT_PASSED: land of a group's land job whose run at its tip failed more IDs than a note holds exits 1, names in next's note as many as fit, how many more failed and limen show, which starts a worker on its branch, and leaves the snapshot identical (2226.885936ms)
  Error: the final line names no job: spawn --note takes 1 to 120 words for the job's lead, and this note has 146 words; shorten it
  {"class":"refused","code":"BAD_NOTE","next":null}

✖ limen group close: a run whose land job's record is damaged closes, exits 0 and names that job with the reading's code (1837.322069ms)
  AssertionError [ERR_ASSERTION]: /tmp/limen-plant-RbkeDq/repo/.limen/jobs/2026-12-10-f001-the-demo-plant-has-group-la-4608baac/record.json: expected JSON, got "{ damaged\n"
  {"class":"environment","code":"BAD_DATA","next":null}
  + actual - expected
    [
  +   4,
  +   false,
  -   0,
      true,
  -   true
    ]
```

Each fails on its finding. Decision 8: the refusal's `next`, run as given, refused `BAD_NOTE` with a null `next`, since
the note held all 45 failed IDs (146 words). Decision 7: the close exited 4 with `BAD_DATA` and printed no land job
line, while `run.json` already read closed (the third value, `true` before and after), the trace after the write that
the finding names.

## Deviations from the ticket

1. `src/job/finalize.ts` (not in Change's list): `countedCommits` counts the commits of a record with a base and a
   branch but no worktree in the job's repository, so the land job's record holds the final result's commits and the
   land's `outcome.md` lists them as for any job (A-070, "as any done job's end does"). A record that names a
   worktree that is missing keeps its side failure (A-102).
2. Change 3 names the reviewer's spawn; `ticketWork` serves the worker's spawn too, so a worker of the ticket takes
   over the land job's branch as a repair. Left at `worker` alone, a worker spawn after `group land` refuses
   `UNLANDED_WORK`, naming `limen continue <land job>`, which refuses `JOB_NO_WORKTREE`, so a FAIL of the land job's
   review would have no repair path.
3. A new refusal code, `ROLE_NO_ENGINE` (spawn and continue declare it), so a spawn of `group-land` refuses by the role
   table instead of a `ROUTE_MISSING` (exit 4) that says only a group starts it. The land job itself never reaches it
   through `continue`: `JOB_NO_WORKTREE` comes first.
4. The rerun check comes before `GROUP_NOT_FINISHED` and `GROUP_CLOSED`, so a closed run that records its land job
   prints it (exit 0); and a done land job the run does not record is recorded on the rerun (T-38 (3)), with a test.
5. Apply takes the group's launch lock before the jobs lock (the order of a group's spawn), beside the jobs lock the
   ticket names, so `group close`'s write of `run.json` under the launch lock cannot drop `landJob`.
6. `docs/jobs.md` (not in Change 6's list): the reviewer's candidate sentence names the group's land job, and the record
   paragraph names `landsGroup`, so neither says less than the code.
7. The success test checks the criteria run's tip right after the command, not the word `pending`: the runner starts
   in the done end and may claim the run at once; the `NO_REVIEW` test waits for the run and checks `passed`.
8. Round 2: the condition is the role table's `engine: false`, not the literal `group-land`, since the reason no
   continuation exists is that no engine runs the job; `group-land` is the one such role, so Decision 5's case is
   exactly this one. A writing job of such a role whose record names no ticket keeps the continuation text: no
   reviewer of a ticket's number reviews it, so no FAIL of its review exists.
9. Round 2: Decision 5 asks for one test; two more come with it, one per mechanism (T-29 (3)): the worker's task names
   the filed review (the outcome's question), and the text and `next` before the filing.
10. Round 2: the docs (`docs/commands.md`, `docs/groups.md`) say what `REVIEW_FAILED` names for the land job, so
    neither says less than the code (Change 6 for round 2's change).
11. Round 2, Decision 6: the Decision names `RUN_NOT_PASSED`, `REVIEW_GIVEN` and `JOB_NO_WORKTREE`; its rule is "every
    refusal of land and continue whose `next` or text names a continuation", and land's path holds two more, so
    `BRANCH_CHANGES_BOARD`'s `next` (`src/job/landing.ts`) and the fix line of `TICKET_CHECK_FAILED`
    (`src/spec/ticket-check.ts`, which builds it) changed as well, each with a test as the Decision asks. Neither file
    is in `## Change`'s list. For every job an engine runs both print what they printed before, byte for byte.
12. Round 2, Decision 6: where a refusal named the continuation in its text only, the text changed and the `next` did
    not: `RUN_NOT_PASSED` for a run not run, for none at the tip and for a job that ended not done keeps `limen show
    <id>`, and `TICKET_CHECK_FAILED` keeps the land again. `REVIEW_GIVEN` before the filing keeps `limen show <review>
    --result` in `next` and names the worker spawn after the filing, the form Decision 5 gave `REVIEW_FAILED`, since a
    worker's spawn refuses `FINDINGS_NOT_FILED` until then.
13. Round 2, Decision 6: `JOB_NO_WORKTREE`'s `next` for a job no engine runs is `limen spawn worker FNNN` with no
    `--note`, as the Decision gives it, so the instruction given to `continue` is not carried; its text says why no
    continuation starts and names the worker that takes over the branch. `BRANCH_CHANGES_BOARD`'s text names no
    continuation, so only its `next` changed.
14. Round 2, Decision 6: Decision 5's test helpers were generalised (`failedLandReview` → `landJobReview`, `failedLand`
    → `settledRefusal`, and `startedBy`), and `finishedRun` and `landedGroup` take files for the final job's commit; the
    assertions of round 1's and Decision 5's tests did not change, but for `JOB_NO_WORKTREE`'s, which the Decision
    changes.
15. Round 3, Decision 7: "a record that cannot be read" is taken as a record the read refuses with a typed error, a
    `LimenError` with its code (`BAD_DATA`, `NOT_MIGRATED`), as `landedMarkers` and `recordOrDamage` take it. A failure
    of the file system to open the file (`EACCES`, `EIO`), which the read lets go on untyped, is no reading of the
    record but the environment's failure, so it still ends the close (T-01: no catch-all); the line is now read before
    the write, under the launch lock, so such a failure ends the close before `run.json` changes and leaves no trace
    (T-38). The read moved from after the write to before it; the output's order is unchanged.
16. Round 3: the docs (`docs/groups.md`, `docs/commands.md`) say what the close line names for a record that cannot be
    read and how the note of `RUN_NOT_PASSED` keeps to 120 words, so neither says less than the code (Change 6 for the
    round's change).

## Unmeasured

- A real group's land on the seat (a team's final job, the criteria runner in a systemd scope, a real reviewer):
  covered here by the fake engine and the tests' systemd only; seat step 8.1 runs a trial group with R-077's prompts.
  `unmeasured`, no M-NN of `plan.md` → `## Measurement` covers groups.

## Open points

- Closed in round 2 (Decision 5): a FAIL of the land job's review made land's `REVIEW_FAILED` name `limen continue
  <land job> "Address …"`, which refuses `JOB_NO_WORKTREE`; it now names `limen spawn worker FNNN` (Round 2 above).
- Answered by Decision 4 (the ticket's Rollback, no code): after a revert, a job record that holds `landsGroup` reads
  as `BAD_DATA`, since the record's validator refuses an unknown key (`object(RECORD_FIELDS)`), and `run.json`'s
  `landJob` is ignored at the parent (`readRun` checks no unknown key).
- Closed in round 2 (Decision 6): land's `RUN_NOT_PASSED` after a failed run at the land job's tip named `limen continue
  <land job> "<instruction>"`, and `REVIEW_GIVEN` of a continue of the land job's reviewer after a FAIL named the
  continue of the land job; both now name `limen spawn worker FNNN` (with the instruction as `--note` for the run), as
  do `BRANCH_CHANGES_BOARD` and `TICKET_CHECK_FAILED`'s fix line, and `JOB_NO_WORKTREE` of the land job names it in
  `next` in place of `null` (Round 2, Decision 6, above).
- Commands outside land and continue still name a continuation of the land job (observed, from the code; no test runs
  them). Decision 6 covers the refusals of land and continue only, so they stay; each continuation they name, run as
  given, now refuses `JOB_NO_WORKTREE` with the worker spawn in its `next`, so the chain ends in a step:
  - a reviewer's spawn at a tip whose run failed, `CRITERIA_FAILED`, and one whose run is not run, `CRITERIA_NOT_RUN`
    (`requirePassedRun` in `src/job/criteria.ts`): `next` `limen continue <land job> "<instruction>"`, and the text
    names the continuation. `group land`'s own `next` is that spawn, so after a failed run of the land job this is the
    likelier way the coordinator meets it, and the instruction is lost on the way to the worker spawn;
  - a worker spawn of another ticket while the land job holds unlanded work, `UNLANDED_WORK` (`checkNoUnlandedWork` in
    `src/job/spawning.ts`): its text names `limen continue <land job> "instruction", or limen abandon <land job>`;
  - `limen ticket check limen/<land job>`: its fix line names `limen continue <land job> "…"` (`continuationFix`);
  - the wake after the owner's one more round (`src/project/project-wake.ts`, "continue job <id> with the filed review's
    findings") and `limen status`'s unlanded work lines (`src/project/summary.ts`), which are R-206's wakes and R-189's
    status lines (Out of scope).
- Closed in round 3 (Decision 8): a failed run's instruction in `RUN_NOT_PASSED`'s worker spawn grew with its failed
  IDs, 11 words and 3 for each failed ID, or 9 for one that timed out and ended by a signal, and past 120 words that
  spawn refused `BAD_NOTE` with a null `next`. The note now keeps to 120 words: as many failed IDs as fit, how many more
  failed and `limen show <land job>`, which lists them all (Round 3 above, with a test that runs the `next`). A
  continuation's instruction, which has no such limit, still names every failed ID.
- Closed in round 3 (Decision 7): `group close` wrote `run.json` closed, then read the land job's record for its line
  outside the lock, so a damaged record failed the close after its write, and every rerun the same way. The line is now
  read before the write, and a record the read refuses gives its code on the line; the close exits 0 (Round 3 above,
  Deviation 15).
- `group close` stays outside the runner (`OUTSIDE_RUNNER` of `test/structure.test.ts`): Change 4 adds one output line,
  which I did not take as a rewrite of the command (D-070 (2)).
- The coordinator's wake for the land job's done end is a done job's wake like any other (its `group` is null); its
  text and the lead's wake are R-206's, `limen status` and the board R-189's lines (Out of scope).
- The land job takes no review round of its own (`round` is set only for a worker or a reviewer); a failed run of its
  criteria counts as a round of the ticket, as any writing job's does (`src/job/rounds.ts`).
