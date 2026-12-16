<!-- PL: Wynik R-232 (szkic wykonawców rund 1 i 2, noc D-273, 16.12): `init` (także z `--drop-leftovers`),
`workspace init`, `ticket new` i `migrate` idą przez runner T-38 (`initOperation`, `workspaceInitOperation`,
`newTicketOperation`, `migrationOperation`), a `validate` każdej trzyma fakty, które `apply` czyta ponownie pod blokadą
(dla `ticket new` wolny numer, dla `migrate` foldery zadań, plan ticketów, planszę i miejsce haka). Dwanaście zwykłych
błędów (dziesięć z ticketu i dwa sprawdzenia `--touches` z modułu Picture) ma kody z testami `CODE:` i migawką, a
nieudany zapis kolejnej prośby kroku ticketów `migrate` podaje klasę i otwarte już prośby (N13). Zapadki spadły
(UNTYPED 48→36, poza runnerem 8→4, rzutowania 30→28, ERRNO_TYPED 6→3, bez testu kodu 42→41); `## Fails before` to
przebieg sesji głównej. Runda 2 (Decision 1) daje `again` funkcji `initProject` i `initWorkspace` oraz ich operacji typ
`string | null` z domyślnym `null`, bez zmiany zachowania poleceń, i poprawia w tym pliku odchylenia 5 (a) i 5 (e) oraz
otwarty punkt o pustym `.limen/`. Stan: zamknięty po dwóch rundach recenzji (obie PASS); bramka rundy 2 4349/4349. -->

# R-232 outcome

## What was done

1. **The four commands on the runner** (Change 1). `initCommand`, `workspaceInitCommand`, `ticketNewCommand` and
   `migrateCommand` are `operationHandler`s that pass their command line as `again`; a caller that is no command
   passes none to `initProject` or `initWorkspace` (round 2, `## Round 2`).
   - `init`: `initOperation(cwd, out, again)` (`src/project/setup.ts:152`). Validate runs the requirements check,
     refuses a folder outside Git (`NOT_A_REPOSITORY`), holds the paths an older Control left and refuses one
     (`LEGACY_CONTROL_PATH`), holds the place of the hook on `main` and refuses a foreign one (`guardRefusal`, as
     before), and holds what is at each project file's path (`plannedFiles`, `:261`), the board generated there as
     before. The lock is `setupLock` (`:140`), the file `.limen/init`. Apply (`initialize`) writes each file its
     validate found missing, then the hook, the job folder, the registration and the ignore line, as before.
   - `init --drop-leftovers`: `dropLeftoversOperation` (`:231`). Validate runs the requirements check and refuses a
     folder in no project (`NOT_A_PROJECT`); it holds no fact, so it names no lock, and apply removes as before.
   - `workspace init`: `workspaceInitOperation` (`:201`). Validate runs the requirements check, refuses a folder in Git
     (`WORKSPACE_IN_GIT`), and holds the project files' paths; same lock and apply as `init`.
   - `ticket new`: `newTicketOperation(request, cwd, { whole, again })` (`src/spec/ticket-folders.ts:316`), run by
     `newTicket` and by `writeNewTicket`, the writer `limen decide --answers` opens its ticket with. Validate refuses an
     argument it cannot take (`checkedTitle`, `:210`: `BAD_ESTIMATE`, `BAD_TITLE`, `BAD_TOUCHES`), then reads the
     repository, the closed tickets' work times for an estimate (`NOT_MIGRATED` as before), the title's length and the
     milestone (`TICKET_CHECK_FAILED` as before), the picture map for `--touches` while the module is on, and the
     template through the read view (`templateBody`, `:363`, `TEMPLATE_NO_OUTCOME`); it holds the next free number of
     the checkout and the plant (`nextFreeCode`) and builds the whole text. The lock is the plant's ticket-number lock
     (`ticketNumberLock`, `src/spec/series.ts:35`, A-055), which replaces `withNextTicketCode`; apply makes the folder
     and writes the file exclusively.
   - `migrate`: `migrationOperation(cwd, dryRun, again)` (`src/job/migration.ts:299`). Validate holds the job folders
     with the jobs that run or start (`jobFolderStates`, `:376`) and refuses a live one (`MIGRATE_JOBS_RUNNING`, exit
     4, as before), reads the owner drift, settings, acceptance and outcome lines, holds the tickets step's plan and the
     board step's and refuses either's stop (unless `--dry-run`), holds the place of the hook on `main` and refuses a
     foreign one (unless `--dry-run`), and plans every folder step, the markers, the modules, the groups' lines and the
     tokens without writing (`jobSteps`, `:400`, with `dryRun` true). The lock is `jobsLock(root)`, the lock under which
     a spawn makes its job's folder. Apply runs the tickets step, the board step, the hook and the job steps in that
     order, each of which finds what an earlier run did, so a run again goes on from the first step not done (Risk).
     `migrate --dry-run` runs only `validated` and prints the planned report (`migrateProjectAt`, `:248`); it takes no
     lock and writes nothing.
   `OUTSIDE_RUNNER` holds R-230's four GitHub commands alone.
2. **Typed refusals** (Change 2). Each of the ten plain errors of Problem is a typed error (table below), and so are
   two more that `ticket new`'s `--touches` check reaches with Picture on (Deviation 1). Each refused or usage code is
   in its entry's `refuses` in `src/registry.ts`; the two comments on untyped refusals (`init`, `workspace init`) name
   the refusals now.
3. **N13** (Change 3). `openRequests` (`src/owner/question-changes.ts:193`) gives its caller each request as soon as it
   is written (`opened`); `migrateTickets` (`src/spec/ticket-migration.ts:546`) wraps a failed request write with
   `keptRequests` (`:617`), as it wraps the commit's failure, so the run ends with the class of a failure after a write
   (`stepFailure`, `STEP_FAILED` for a file system error) and names each request already opened; its `next` is `limen
   migrate` when the failure names none.
4. **System errors** (Change 4). `series.ts`'s three handlers (`archiveRows`, `subdirectories`, `real`) test
   `missingPath` and rethrow anything else; its two casts went. `templateBody` reads the project's template through the
   runner's read view (`view.text`, a missing file undefined), so `ticket-folders.ts` has no handler and no
   `ErrnoException` left. `setup.ts`'s `pathExists`, now used only by `ensureIgnored`, tests `missingPath` too
   (Deviation 5 (e)).
5. **Tests** (Change 5), each written before the code and run against HEAD's code (Proof):
   - `test/cli/init.test.ts`: `NOT_A_REPOSITORY:`, `NOT_A_PROJECT:`, `LEGACY_CONTROL_PATH:`; the first two run in a
     folder beside the plant's project, which the snapshot digests with the seat's folder (`snapshot(p.root,
     ["../outside", "../.limen"])`).
   - `test/cli/workspace.test.ts`: `WORKSPACE_IN_GIT:`, on a plant with the workspace module on in its published copy,
     so the shared step passes and the command's own check refuses.
   - `test/cli/ticket.test.ts`: two `BAD_TITLE:` (a title of two lines; one with no letter or digit), `BAD_TOUCHES:`,
     `TEMPLATE_NO_OUTCOME:`, `BAD_BRANCH:` and `BRANCH_IS_TARGET:` (ticket check), and, for Deviation 1,
     `TICKET_CHECK_FAILED: ticket new --touches with a place id the picture map lacks …` and `PICTURE_INVALID: ticket
     new --touches while the picture map has an error …`.
   - The race tests, one per converted command, each importing its operation inside the test and comparing the
     snapshot after the change with the one after apply's refusal: `STATE_CHANGED: an init whose hook on main a hook of
     the project's own replaced …` and `STATE_CHANGED: a workspace init whose project file another process wrote …`
     (`test/project/setup.test.ts`, new), `STATE_CHANGED: a ticket new whose number another ticket took …`
     (`test/spec/ticket-folders.test.ts`, new), `STATE_CHANGED: a migrate whose job folders another process changed …`
     (`test/job/migration.test.ts`, new).
   - N13: `T-38: a run whose second request fails to write ends as a failure after a write, with its class, and names
     the request it opened` (`test/spec/ticket-migration.test.ts`); a dangling link at `.limen/questions/Q-002.json`
     makes the second request's exclusive write fail with `EEXIST` after `Q-001.json` is written.
6. **Ratchets** (Change 6): see below.

## Codes and their sites

Lines are at the working tree of this change. "existing" marks a code another command already throws for the same
failure (T-18: one word per thing).

| Code | Class | Command | Site |
|---|---|---|---|
| `NOT_A_REPOSITORY` (existing, `ticket commit`'s) | refused, `next` `limen workspace init` | init | `src/project/setup.ts:159` (`initOperation`) |
| `LEGACY_CONTROL_PATH` | refused, `next` `limen init` (a fix by hand, then the same command, as `MAIN_HOOK_FOREIGN`) | init | `src/project/setup.ts:170` (`initOperation`) |
| `WORKSPACE_IN_GIT` | refused, `next` `limen init` | workspace init | `src/project/setup.ts:212` (`workspaceInitOperation`) |
| `NOT_A_PROJECT` (existing, `repoRoot`'s) | refused, `next` null | init --drop-leftovers | `src/project/setup.ts:238` (`dropLeftoversOperation`) |
| `BAD_TITLE` | usage, `next` `limen ticket new --help` (as `BAD_ESTIMATE`) | ticket new | `src/spec/ticket-folders.ts:220` (not one line), `:231` (no letter or digit) (`checkedTitle`) |
| `BAD_TOUCHES` | usage, `next` `limen ticket new --help` | ticket new | `src/spec/ticket-folders.ts:224` (`checkedTitle`) |
| `TEMPLATE_NO_OUTCOME` | refused, `next` null (only an edit of the template mends it, as `ticket new`'s `TICKET_CHECK_FAILED`) | ticket new | `src/spec/ticket-folders.ts:376` (`templateBody`) |
| `PICTURE_INVALID` (existing, `picture build`'s) | refused, `next` `limen picture build --dir <map> --strict` | ticket new --touches, Picture on (Deviation 1) | `src/picture/ticket-map.ts:86` (`checkTouches`) |
| `TICKET_CHECK_FAILED` (existing) | refused, `next` null | ticket new --touches, Picture on (Deviation 1) | `src/picture/ticket-map.ts:96` (`checkTouches`) |
| `BAD_BRANCH` (existing, `spawn`'s) | usage, `next` null | ticket check | `src/spec/ticket-check.ts:228` (`checkBranchTickets`) |
| `BRANCH_IS_TARGET` | usage, `next` null (only the caller knows the branch; a placeholder is no `next`, T-37) | ticket check | `src/spec/ticket-check.ts:236` (`checkBranchTickets`) |

Registry (`src/registry.ts`): `init` gains `LEGACY_CONTROL_PATH`, `NOT_A_PROJECT`, `NOT_A_REPOSITORY`; `workspace init`
gains `WORKSPACE_IN_GIT`; `ticket new` gains `BAD_TITLE`, `BAD_TOUCHES`, `PICTURE_INVALID`, `TEMPLATE_NO_OUTCOME`;
`ticket check` gains `BAD_BRANCH`, `BRANCH_IS_TARGET`. `migrate` gains none: its one refusal of its own before this
change, `MIGRATE_JOBS_RUNNING`, is the environment's (exit 4) and stays so.

## Ratchets

| Ratchet | File | Before | After | Sites removed |
|---|---|---|---|---|
| `UNTYPED_THROWS` | `test/structure.test.ts` | 48 | 36 | setup 4, ticket-folders 4, ticket-check 2, ticket-map 2 (Deviation 1) |
| `OUTSIDE_RUNNER` | `test/structure.test.ts` | 8 | 4 | `init`, `migrate`, `ticket new`, `workspace init` |
| `CASTS.runtime` | `test/structure.test.ts` | 30 | 28 | series 2 |
| `ERRNO_TYPED` | `test/structure.test.ts` | 6 lines | 3 | series 2, ticket-folders 1 |
| `THROWLESS_HANDLERS` | `test/structure.test.ts` | setup 1, series 3, ticket-folders 1 | the three entries gone | |
| `WITHOUT_CODE_TEST` | `test/registry.test.ts` | 42 | 41 | `NOT_A_PROJECT` got its test |

`READ_WAITS` of `test/structure.test.ts` loses its `src/spec/series.ts` entry: the module holds no wait since its
`withLock` went (the walk named the entry stale). `JSON_PARSE`, `CASTS.test`, `WITHOUT_SNAPSHOT` and
`WITHOUT_SUCCESS_TEST` are unchanged: every new `CODE:` test compares the snapshot, the `UNTYPED:` test of
`test/outcome.test.ts` keeps its name (Deviation 6), and no new test is named `limen workspace init: …`.

## Proof

All from the repository root, by D-161 (a) without the full gate; plain `node --test`, no private TMPDIR. At the
working tree of round 1 (round 2's runs are in `## Round 2`):

| Command | Exit | Counts |
|---|---|---|
| AC-1: `node --test test/cli/init.test.ts test/cli/workspace.test.ts test/cli/ticket.test.ts test/cli/migrate.test.ts test/spec/tickets.test.ts test/spec/ticket-migration.test.ts` | 0 | 306 / 306 pass |
| AC-2: `node --test test/structure.test.ts test/registry.test.ts` | 0 | 139 / 139 pass |
| AC-3: `git grep -n -e 'throw new Error(' -e 'ErrnoException' -- src/project/setup.ts src/spec/ticket-folders.ts src/spec/ticket-check.ts src/spec/series.ts src/spec/ticket-migration.ts src/job/migration.ts` | no line printed and no error reported (`git grep` exits 1 when nothing matches; the allow-list lets no `echo $?` follow it) | no line |
| AC-4: `npx tsc --noEmit` | 0 | |
| AC-5: `npx biome check --error-on-warnings src test` | 0 | 428 files |
| `node --test test/project/setup.test.ts test/spec/ticket-folders.test.ts test/job/migration.test.ts test/outcome.test.ts test/operation.test.ts test/cli/picture.test.ts test/cli/decide.test.ts` | 0 | 118 / 118 pass |
| `node --test test/outcome.test.ts test/cli/ticket.test.ts test/structure.test.ts test/registry.test.ts test/cli/picture.test.ts` | 0 | 324 / 324 pass |
| `node --test test/project/seat.test.ts test/project/modules.test.ts test/project/main-guard.test.ts test/project/leftovers.test.ts test/job/record.test.ts test/job/statistics.test.ts test/runtime/reap.test.ts test/runtime/hook-set.test.ts test/seat/main-watch.test.ts test/research/fetch.test.ts test/cli/status.test.ts test/runtime/context-message.test.ts test/word-cut.test.ts test/templates.test.ts test/limit-registry.test.ts` | 0 | 411 / 411 pass |
| `node --test --test-name-pattern="a workspace spawn with --repo and the workspace module off\|a workspace job works in one child repository\|land --note writes the coordinator's note\|spawn returns before --prepare; the daily prune\|a continuation of a workspace job after the workspace module went off" test/cli/spawn.test.ts test/cli/land.test.ts test/cli/seat-sweep.test.ts test/cli/continue.test.ts` (the other tests that run `workspace init`, `init` or `ticket new`) | 0 | 5 / 5 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | |

One run on the way failed, by this change: `node --test test/cli/decide.test.ts test/cli/answer.test.ts
test/operation.test.ts test/outcome.test.ts test/help.test.ts test/old-names.test.ts test/final-line.test.ts
test/limit-registry.test.ts test/config.test.ts test/word-cut.test.ts test/templates.test.ts` → exit 1, 290 tests, 289
pass, 1 fail: `UNTYPED: a refusal that carries no type of its own exits 1 with code UNTYPED` (`test/outcome.test.ts`),
`2 !== 1` with `{"class":"usage","code":"BAD_TITLE",…}`, since its example of an untyped refusal was `ticket new " "`,
which this change types. The run was made twice, the second with the dot reporter only to read the failure the first
run's output cut; both failed on that one test. The test changed its example (Deviation 6) and passes in the 118 and
324 rows above.

### The new tests against HEAD's code

Protocol step 2: the tests were written first and run while only the test files had changed, the code being HEAD's:
`node --test --test-name-pattern="NOT_A_REPOSITORY: limen init|NOT_A_PROJECT: limen init|LEGACY_CONTROL_PATH|WORKSPACE_IN_GIT|BAD_TITLE|BAD_TOUCHES|TEMPLATE_NO_OUTCOME|BAD_BRANCH: ticket check|BRANCH_IS_TARGET|T-38: a run whose second request|STATE_CHANGED: an init|STATE_CHANGED: a workspace init|STATE_CHANGED: a ticket new|STATE_CHANGED: a migrate|log cannot be read" test/cli/init.test.ts test/cli/workspace.test.ts test/cli/ticket.test.ts test/cli/migrate.test.ts test/spec/ticket-migration.test.ts test/project/setup.test.ts test/spec/ticket-folders.test.ts test/job/migration.test.ts`
→ exit 1, 16 tests, 0 pass, 16 fail:

- the eleven `CODE:` tests of the CLI end with `{"class":"refused","code":"UNTYPED","next":null}` and exit 1, where they
  expect their code (and exit 2 for the usage errors); e.g. `NOT_A_REPOSITORY: …` got `init requires a Git repository;
  run 'git init' first, or use 'limen workspace init' for a non-Git workspace`, `BRANCH_IS_TARGET: …` got `ticket check
  compares a branch with main; name the branch to check: limen ticket check BRANCH`, `TEMPLATE_NO_OUTCOME: …` got
  `ticket template needs an ## Outcome section`;
- the four race tests end with `TypeError: initOperation is not a function` (`workspaceInitOperation`,
  `newTicketOperation`, `migrationOperation`), the operations being new;
- the N13 test fails its `instanceof LimenError` check on a plain `Error: EEXIST: file already exists, link
  '…/.limen/questions/Q-002.json.<pid>.<hex>.tmp' -> '…/.limen/questions/Q-002.json'`;
- the changed expectation of `a failed job whose log cannot be read stops the migration with the error and writes no
  record` (`test/cli/migrate.test.ts`) got `[1, 'UNTYPED', false]` where it expects `[4, 'CHECK_FAILED', false]`
  (Deviation 5 (b)).

The two tests of Deviation 1 were written after the runner change of `ticket new` and before the change of
`src/picture/ticket-map.ts`: `node --test --test-name-pattern="place id the picture map lacks|while the picture map
has an error" test/cli/ticket.test.ts` → exit 1, 2 / 2 fail, each with `{"class":"environment","code":"CHECK_FAILED",
"next":null}` and exit 4. At HEAD the same two end with `UNTYPED` and exit 1 (HEAD's `checkTouches` throws the plain
errors those messages name), which is not the code they expect either; the main session's `fails-before.mjs` run is
the check of that.

## Fails before

The main session's run on round 1's tree, whose test files round 2 did not change (round 2 changed only
`src/project/setup.ts`'s types and this file; its gate `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-232.r2.gate` → exit 0, 4349/4349, the tools 872/872), after round 1's gate (`node
adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-232.gate` → exit 0, 4349/4349, the tools 872/872): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-232.fails` → exit 0. It ran the eleven new
and changed test files (`test/cli/init.test.ts`, `test/cli/migrate.test.ts`, `test/cli/ticket.test.ts`,
`test/cli/workspace.test.ts`, `test/outcome.test.ts`, `test/registry.test.ts`, `test/spec/ticket-migration.test.ts`,
`test/structure.test.ts`, `test/job/migration.test.ts`, `test/project/setup.test.ts`,
`test/spec/ticket-folders.test.ts`) on HEAD `515f1d67`'s code: 492 tests, 468 pass, 24 fail. The 24:

- the seventeen new tests of Change 5 (Deviation 1's two included):
  - `NOT_A_REPOSITORY: limen init outside a Git repository exits 1, names limen workspace init in next, and leaves the
    snapshot identical`
  - `NOT_A_PROJECT: limen init --drop-leftovers outside every project and workspace exits 1 and leaves the snapshot
    identical`
  - `LEGACY_CONTROL_PATH: limen init in a repository that holds a path Control left exits 1, names the path, and leaves
    the snapshot identical`
  - `WORKSPACE_IN_GIT: limen workspace init inside a Git repository exits 1, names limen init in next, and leaves the
    snapshot identical`
  - `BAD_TITLE: ticket new with a title of two lines exits 2, says a title is one line, and leaves the snapshot
    identical`
  - `BAD_TITLE: ticket new with a title with no letter or digit exits 2, says its folder needs one, and leaves the
    snapshot identical`
  - `BAD_TOUCHES: ticket new --touches with a place id twice exits 2, names the form, and leaves the snapshot identical`
  - `TEMPLATE_NO_OUTCOME: ticket new with a project template that has no ## Outcome exits 1, names the template, and
    leaves the snapshot identical`
  - `TICKET_CHECK_FAILED: ticket new --touches with a place id the picture map lacks exits 1, names the id, and leaves
    the snapshot identical`
  - `PICTURE_INVALID: ticket new --touches while the picture map has an error exits 1, names the strict build of the map
    in next, and leaves the snapshot identical`
  - `BAD_BRANCH: ticket check of a branch name that starts with - exits 2, names it, and leaves the snapshot identical`
  - `BRANCH_IS_TARGET: ticket check on main with no branch named exits 2, says to name the branch to check, and leaves
    the snapshot identical`
  - `STATE_CHANGED: an init whose hook on main a hook of the project's own replaced between validate and apply exits 3,
    names the same init and leaves the snapshot identical`
  - `STATE_CHANGED: a workspace init whose project file another process wrote between validate and apply exits 3, names
    the same init and leaves the snapshot identical`
  - `STATE_CHANGED: a ticket new whose number another ticket took between validate and apply exits 3, names the same
    ticket new and leaves the snapshot identical`
  - `STATE_CHANGED: a migrate whose job folders another process changed between validate and apply exits 3, names the
    same migrate and leaves the snapshot identical`
  - `T-38: a run whose second request fails to write ends as a failure after a write, with its class, and names the
    request it opened` (N13)
- the changed test of Deviation 5 (b): `a failed job whose log cannot be read stops the migration with the error and
  writes no record`;
- the six ratchets of `test/structure.test.ts` whose lists or baselines change (Change 6): `T-01: the untyped throw new
  Error( sites … are as many as their baseline count`, `T-38: every change command goes through the runner, except
  the listed ones, and no listed one does`, `T-27: the casts … are as many as their baseline count`, `T-01: the
  handlers … that can end without a throw are, file by file, the baseline's`, `T-04: no read command's handler reaches
  a wait through its imports, but the named bounded readings and waits of change operations` (HEAD's `series.ts`
  imports `withLock`, which the list no longer names) and `T-25: outside src/system-error.ts no file … checks an
  error's code by hand, beyond the listed lines` (HEAD's three `ErrnoException` lines).

The 468 that pass at HEAD are the existing tests, `test/outcome.test.ts`'s `UNTYPED:` test with its new example
(Deviation 6), and `test/registry.test.ts`'s `WITHOUT_CODE_TEST` ratchet, whose count at HEAD's registry with the new
`CODE:` tests is its new baseline.

## Deviations from the ticket

1. **Two more plain errors typed, in `src/picture/ticket-map.ts`.** Change 1 puts `--touches` in `ticket new`'s
   validate, and the runner reads a plain `Error` there as a failed read (`CHECK_FAILED`, exit 4,
   `src/operation.ts`). `checkTouches`, which the core reaches through the Picture seam while the module is on, threw
   two plain errors the ticket's inventory did not list: a map with an error diagnostic and a place the map lacks.
   Left untyped they would have moved from `UNTYPED` (exit 1) to `CHECK_FAILED` (exit 4), the class of a broken
   environment, for two refusals (proven by the run above). Both are typed with codes that already name the same
   failure: `PICTURE_INVALID`, as `picture build --strict` names a map with an error, with that build of the same
   folder in `next`; `TICKET_CHECK_FAILED`, as `ticket check` names a ticket's place the map lacks. `ticket new`
   declares `PICTURE_INVALID`; it declared `TICKET_CHECK_FAILED` already. `UNTYPED_THROWS` falls by 12, not 10, and the
   Picture sites R-238 types are two fewer.
2. **Codes reused** (T-18): `NOT_A_REPOSITORY`, `NOT_A_PROJECT`, `BAD_BRANCH`, `PICTURE_INVALID` and
   `TICKET_CHECK_FAILED` already name the same failure elsewhere; the two title errors share `BAD_TITLE`, each with its
   own message. New codes: `LEGACY_CONTROL_PATH`, `WORKSPACE_IN_GIT`, `BAD_TOUCHES`, `TEMPLATE_NO_OUTCOME`,
   `BRANCH_IS_TARGET`.
3. **Classes and `next`s** (T-02, D-046): a title, `--touches` and a branch argument are usage errors; the project's
   state (no Git, Git where a workspace must have none, a Control path, a template, a map) is a refusal.
   `BRANCH_IS_TARGET` is a usage error, since the fix is to name the branch to check, whether the call named the
   target or named none on it. `WORKSPACE_IN_GIT` names `limen init`, the setup a Git repository takes, by symmetry
   with the ticket's `limen workspace init` after `init` outside Git.
4. **Locks** (the ticket leaves them to the implementer). `init` and `workspace init`: `setupLock`, the file
   `.limen/init` of the folder set up, a new lock, since no lock guarded the project's files before; `ticket new`: the
   plant's ticket-number lock it took before (A-055), now as the runner's lock (`ticketNumberLock`); `migrate`:
   `jobsLock`, the lock under which a spawn makes its job's folder, so no job starts between the re-check of the job
   folders and the job steps. `init --drop-leftovers` holds no fact and takes no lock.
5. **What a run does differently** (each a consequence of Change 1):
   (a) Two `ticket new` runs at once: the one whose held number the other took ends in `STATE_CHANGED` (exit 3, its
   command line in `next`), where before the lock gave it the next number. The ticket asks this ("for `ticket new` the
   next free number"). The ticket that `limen decide --answers` opens to record an answer in `docs/` goes through the
   same operation (`writeNewTicket` runs `newTicketOperation`), so it too ends in `STATE_CHANGED` when another run takes
   its held number in between, with `next` null: `writeNewTicket` passes no command line (`again: null`), and
   `notOpened` (`src/owner/decision-changes.ts:577`) keeps the class and code, says that the decision is recorded and
   the question closed, and names the `limen ticket new` with the ticket's title that opens it (review note 3). Change
   1 holds the next free number for every opening of a ticket; that exit 3 writes nothing of the ticket, so the named
   `limen ticket new` opens it with the next free number (T-02: exit 3 is safe to retry).
   (b) `migrate` plans every folder step in its validate, writing nothing, in a real run too, so a folder whose files
   do not read stops the run before its first write; that read failure is now `CHECK_FAILED` (exit 4) before the
   tickets step, where it was `UNTYPED` (exit 1) after the tickets and board steps. `test/cli/migrate.test.ts` "a
   failed job whose log cannot be read …" changes its expectation to `[4, "CHECK_FAILED", false]`; what it tests, the
   stop with the error and no record written, stays.
   (c) A real `migrate` reads the folders twice (validate's plan, apply's steps), and validate also plans the markers,
   modules, groups and tokens, which only a dry run prints.
   (d) `init` and `workspace init`: a project file another process made between validate and apply ends the run in
   `STATE_CHANGED`, where before it was kept with a `kept` line, or failed the exclusive write after earlier files.
   (e) `pathExists` of `setup.ts` (the `.gitignore` check) took every failure of its `access` for "absent". `access`
   with no mode checks only that the path exists, so an unreadable `.gitignore` read as present and its `readFile`
   threw, at HEAD as now (review note 1). What HEAD took for "absent" was an existence check that failed for another
   reason than a missing path, such as a link loop at `.gitignore` (`ELOOP`): init then wrote a new `.gitignore` with
   the ignore line alone, renamed over the link (`atomicWrite`). It now takes only a missing path for "absent"
   (`missingPath`, T-01) and throws any other failure.
   (f) `keptRequests` gives `limen migrate` as `next` when the failure names none (a file system error), since its
   message says a run again finds the kept requests.
   (g) `ticket new` checks its arguments (estimate, title, `--touches`) before it reads the job records for an
   estimate; before, the read came first. The `opened:` date comes from `localDay()` of `src/spec/lanes.ts`, the same
   form as the inline copy it replaces.
6. **Tests changed beyond Change 5.** `test/outcome.test.ts` `UNTYPED: a refusal that carries no type of its own …`
   used `ticket new " "` as its example of an untyped refusal; the example is now `picture serve --port http` on a
   plant with Picture on (a read command no ticket here touches), as R-103 moved it before; the name stays, so
   `WITHOUT_SNAPSHOT` keeps its entry. `test/cli/migrate.test.ts`: 5 (b). `test/structure.test.ts`: the stale
   `READ_WAITS` entry.
7. **Test places.** The race tests are unit tests of the operations, in new files that mirror `src/` (T-29 (1)):
   `test/project/setup.test.ts`, `test/spec/ticket-folders.test.ts`, `test/job/migration.test.ts`; AC-1's command does
   not run them, so the Proof runs them apart. The `init` race test runs on the plant's initialized project, a second
   init, since in a fresh repository the setup lock makes `.limen/` (Open points).
8. **`openRequests` takes a callback** (`src/owner/question-changes.ts`, outside the row's files): N13 needs the
   requests written before a later write failed, which only the writer knows; the lock and the order of the writes are
   as before.

## Unmeasured

None: every change runs in the tests above.

## Open points

- A `STATE_CHANGED` of `init` or `workspace init` in a folder with no `.limen/` leaves that folder, empty: the setup
  lock's file lives there, and the lock module makes its folder (the lock's own file is the first write,
  `src/operation.ts`). `migrate`'s `jobsLock` (`src/job/reference.ts:87`, a file in `.limen/`) leaves it too in a
  project with no `.limen/`, on every run that reaches apply, a run with nothing to do included, not only on a
  `STATE_CHANGED` (review note 4): every run but `--dry-run` takes the lock (`migrateProjectAt`,
  `src/job/migration.ts:248`), and the lock module makes the lock's folder for every lock (`acquire`,
  `src/lock.ts:291`). It is a property of the lock, which this ticket does not change.
- After apply's re-check, `installMainGuard` reads the hook's place once more before it writes the hook; a foreign hook
  that comes in that moment refuses inside apply (`REFUSED_AFTER_VALIDATE`, exit 5) after the project files (`init`)
  or the ticket and board commits (`migrate`) are written. Closing it needs the hook's writers to share a lock.
- `src/spec/ticket-moves.ts:729` (`renumberOperation`) still builds the ticket-number lock's path by hand;
  `ticketNumberLock` could serve it (outside this ticket's files).
- `docs/commands.md` lists the 21 change commands of the runner's shape without these four and names none of the new
  codes; `docs/seat/agent-setup.md:149` cites `src/project/setup.ts:39,91`, lines that no longer say what it says. The
  ticket names no doc change; the docs are written from the final code later (R-081).
- No test failed for an environmental reason in these runs; the GitHub poller's tests, which need a private TMPDIR,
  were not among them.

## Round 2

The fix of review round 1's note 2 (`review.md`), as `ticket.md` → Decision 1 settles it, made by a fresh implementer
in the night run of D-273.

- **The change.** `again` of `initProject` and `initWorkspace` (`src/project/setup.ts:89`, `:106`) is `string | null`
  with `null` as its default, as `steerJobs` takes it (`src/job/steer-delivery.ts:35`), and so is `again` of the two
  operations they call, `initOperation` (`:152`) and `workspaceInitOperation` (`:201`), as `steerOperation` takes it;
  `dropLeftoversOperation` takes none. The command handlers (`src/commands/init.ts`) pass their command line as before.
  A caller that is no command, the group fixture `bin/limen-group-fixture.mjs` (a setup script with no final line,
  which `tsc` does not check), passes none, and its `STATE_CHANGED` names no `next`, which the type now says;
  `initProject`'s comment names that caller. The runner read a missing `again` as null before too (`operation.again ??
  null`, `src/operation.ts`), so no behaviour changes.
- **No new test.** `initProject` runs validate and apply in one `runOperation` call, so a test can change a held fact
  between them only through a second process at a moment it does not control, a test that would pass or fail by its
  timing (z. 17). A test that called an operation with no `again` would pass on round 1's code too, since the runner
  reads a missing `again` as null. `npx tsc --noEmit` and the existing tests are the proof.
- **This file.** Deviation 5 (e) (note 1), Deviation 5 (a) (note 3) and the first open point (note 4) are corrected,
  and the lines of `src/project/setup.ts` in `## What was done` and in the codes table are at round 2's working tree;
  the other files' lines did not move. `## Fails before` is the main session's run of round 1, unchanged.
- **Deviations from the ticket:** none. `ticket.md` → Decision 1 gives the operations "the same type where they need
  it"; the default `null` on them follows the main session's brief for this round and `steerOperation`'s form.

From the repository root, by D-161 (a) without the full gate; plain `node --test`, no private TMPDIR:

| Command | Exit | Counts |
|---|---|---|
| `npx tsc --noEmit` | 0 | |
| `node --test --test-reporter=dot test/cli/init.test.ts test/cli/workspace.test.ts test/project/setup.test.ts test/bin/limen-group-fixture.test.ts` | 0 | 45 / 45 pass (33 + 3 + 2 + 7) |
| `node --test --test-reporter=dot test/structure.test.ts test/registry.test.ts` | 0 | 139 / 139 pass |
| `npx biome check --error-on-warnings src/project/setup.ts` | 0 | 1 file |
| AC-5: `npx biome check --error-on-warnings src test` | 0 | 428 files |
| AC-3: `git grep -n -e 'throw new Error(' -e 'ErrnoException' -- src/project/setup.ts src/spec/ticket-folders.ts src/spec/ticket-check.ts src/spec/series.ts src/spec/ticket-migration.ts src/job/migration.ts` | no line printed and no error reported, as in round 1 | no line |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files |
