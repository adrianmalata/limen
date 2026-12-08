<!-- PL: Wynik R-181 (T-07, A-073; D-238 (2)), szkic implementera nocy 7/8.12. `limen spawn <role> <FNNN>` startuje
workera albo reviewera po numerze ticketu: ticket z `planned/` przenosi commit operacji `ticket start`, rekord trzyma
ticket z numeru, recenzent bierze gałąź najnowszego zakończonego workera ticketu z niewylądowaną pracą, a nowy worker
przejmuje ją jako naprawę; wolny tekst, `--task-file`, `--role` i `--review` są odrzucane (exit 2 z `next`), a `--note`
ma od 1 do 120 słów. Linia `Ticket:` w podpowiedzi joba czyta rekord; testy plantu przechodzą na nową formę przez
`spawnWords`. Po nieudanej bramce sesji głównej (8.12) każdy test, który porównuje migawki po zakończonym jobie, czeka
na zwolnienie blokady joba przez runner kryteriów (`lockReleased` w test/plant.ts). Stan: zamknięty w nocy 7/8.12
(bramka 3462/3462 po poprawce, recenzja PASS w rundzie 1; dwie uwagi dla R-182, przykład joba dymnego dla dnia). -->

# R-181 outcome: a ticket's job is spawned by its number

Drafted by the implementer on 2026-12-08, in the night run (D-161 (a)): the tests of the ticket's scope and of every
file whose spawns the change touches, `npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-7), the
`fails-before.mjs` run (AC-6) and the review are the main session's, whose runs and decisions closed it. `ticket.md` → Decisions (1)–(5) are followed as
written; the points that needed an engineering choice are under Deviations.

## Done

1. **The command line (Change 2, Decision (1)).** `src/registry.ts`, the `spawn` entry: the positional `role` first,
   then `subject` (`"FNNN|task"`, a text that drops lone `--`, optional, replaced by `--task-file`); `--note <text>`;
   `--role` and `--review` removed (`ROLE_REMOVED`); the summary "start a worker or a reviewer of a ticket by its number,
   or a module role's job with its task"; the example `limen spawn worker F012`. `refuses` gains `NO_TICKET` and
   `TICKET_CLOSED` (`TICKET_FOUND`), `BOARD_NOT_GENERATED` and `TICKETS_UNCOMMITTED` (`BOARD_WRITE`, both moved above
   `SPAWN`), `BAD_NOTE`, `NO_CANDIDATE`, `TICKET_BRANCH` and `TICKET_ROLE_TASK`, and drops `BAD_ROLE` and
   `REVIEW_WITH_ROLE`, which nothing throws now. `src/commands/spawn.ts` passes the words as `line: { role, words }`.
2. **What the words ask (Change 3, Decisions (4), (5)).** `askedSubject` (`src/job/spawning.ts`): an in-process caller's
   task, role and `review` stand as given (GitHub, a group's team launch); on the command line `reviewer` asks a review;
   a worker or a reviewer outside a group takes exactly one ticket number, and task words, two numbers, a number with
   words beside it, or `--task-file` exit 2 with `TICKET_ROLE_TASK`, its `next` the spawn by the one number the words
   name, else `limen spawn --help`; a first word that is no role name is the form before R-181, a worker's task, and
   refuses the same way; any other role, and a group's member, take task words as before. `--note` is checked in
   validate (`leadSection`): 1 to `note-words` words, else `BAD_NOTE` (exit 1), and it stands in the task under
   `## Lead from the coordinator (a lead, not a fact)` (`LEAD_HEADING`, exported for R-182 and the tests).
3. **The ticket from its number (Change 3, Decision (2)).** `spawnTicket`: a worker's ticket is the one
   `startOperation` would start; its validate runs in the spawn's validate with the same view, so its held fact is read
   again under the spawn's lock (T-38), and a planned ticket's move is the plan's `start`, which `createSpawn` applies
   first under the ticket lanes' lock (`startedBase`): the start's own commit and trailer, then HEAD as the job's base,
   so its worktree holds the ticket in `active/`. A reviewer's ticket is its open folder (`openTicketFolder`, new in
   `src/spec/ticket-moves.ts`, the start's `missingRefusal`), never moved. Both take, held, the ticket's newest finished
   worker with unlanded work (`newestWork`, new in `src/job/unlanded.ts`, read through `countedRecord`): a reviewer
   reviews its branch and tip as `--review --branch` did, `NO_CANDIDATE` (exit 1, `next` `limen status --ticket FNNN`)
   with none; a worker takes that branch, and with it the worktree and the work, as a repair, unless that worker is in
   `needs-decision`. The task is `Ticket: <path>` and the lead (R-182 builds the rest); the record's `ticket` is the
   path where the start puts it, with the criteria read where HEAD and the published copy hold the ticket now
   (`taskCriteria`); the at-base check reads that path (`assertTicketAtBase`). `taskTicket` and `SEVERAL_TICKETS` stay
   for the task of a role that takes one, a group's member and an in-process caller (`src/job/criteria.ts` comments).
4. **Removed flags (Change 2, T-18, Migration).** `src/old-names.ts`: `--role` and `--review` of `spawn` (R-181); each
   `next` is built from the old words by `spawnNext`: the role, then the one ticket number the old task named, a
   reviewer's `--base` and `--head` kept, or a module role's task and flags, else `limen spawn --help`. `NextOf.of`
   gets the removed flag's value, which `removedFlagRefusal` of `src/parser.ts` now passes, so `--role researcher` and
   `--role=researcher` name `limen spawn researcher …`. `continue --review`'s line names `limen spawn reviewer FNNN`.
5. **Messages in `src/` (Change 2).** `reviewOfTip` of `src/job/land-conditions.ts` (R-071's refusals) is `limen spawn
   reviewer <FNNN> --head <tip>` of the job's ticket, null for a job of no ticket; `STEER_REVIEWER`'s message, the
   group packet's worker allowance line and `SPAWN_LEAD_ROLE`'s message name the new form.
6. **The limit (Change 2).** `note-words` of `src/limit-registry.ts` gains spawn's place (`leadSection`) and its test;
   a limit's `test` may be one per place (`Proof | [Proof, ...Proof[]]`), which `test/limit-registry.test.ts` reads;
   `docs/setup.md`'s generated table follows.
7. **The job cue (Change 4).** `jobTicket` of `hook/communication.ts` reads the job's record's `ticket`, not `task.md`.
8. **`src/spec/ticket-moves.ts` (Change 3).** Its header names the worker's spawn that takes `startOperation`.
9. **The plant (Change 5).** `spawnJob` keeps its call form and spawns through `spawnWords`: `--role <role>` of a role
   that takes a task gives its task words, a group member's spawn too; any other is a worker's or, with `--review`, a
   reviewer's of the ticket the script's `Ticket:` line names, else of the job on `--branch`, else the plant's F001, with
   the script, its `Ticket:` lines left out, as `--note`; a script over 120 words goes into a file of the plant that the
   note names, `script <path>`, which the fake engine expands (Risk 1). `workspaceTicket` writes the plant's ticket into
   a workspace. The tests that spawn by hand use the new form; tests about a job of no ticket plant such a record
   (`land.test.ts`, `plant.test.ts`), and tests that need a review spawn a worker of the ticket first.
10. **Templates (Change 6, T-09).** `templates/manual.md`, Default loop: step 2 is `limen spawn worker FNNN` with
    `--note` (its limit mark added), step 1 drops the start that the spawn now makes, step 5 is `limen spawn reviewer
    FNNN`, step 6's repair and re-review use the new form (their `main:<path>` stays for R-183), and Recovery's
    `--branch` line names the takeover; the Tasks section, R-182's, is unchanged. The coordinator's message shrinks by
    604 bytes (≈151 tokens): `templates/manual.md` 17,773 → 17,202 bytes, the golden
    `test/runtime/context-message/owner-facing-coordinator.md` 26,912 → 26,308. `templates/worker.md` and
    `templates/reviewer.md` show no spawn, so they are unchanged. `templates/modules/research/manual.md`'s two examples
    drop the removed `--role`.
11. **Docs (Change 7).** `docs/commands.md`: the help lines, the spawn forms, a paragraph "By the ticket's number", and
    Routes, Unlanded work first, Review rounds, `--base`/`--head` and land's review `next`; `docs/jobs.md`: How work
    runs, Requests, a section "How a job gets its ticket", Reviews, the coordinator's commands and labels;
    `docs/setup.md`: the routes' roles, the extension example and Start a worker.
12. **Tests (Change 1).** `test/cli/spawn.test.ts`: new tests for the takeover by number, the planned ticket's start
    commit and base, `NO_TICKET`, `TICKET_ROLE_TASK` (task words, the form before R-181, two numbers or a number with
    words, a reviewer's `--task-file`), the reviewer's candidate, `NO_CANDIDATE`, `TICKET_BRANCH`, a 120-word note,
    `BAD_NOTE` (0 and 121 words) and a researcher's task words; the existing tests use the new form, the review tests
    of a branch no record names move to `test/job/spawning.test.ts` (in process, as GitHub's), and the test of a
    reviewer without `--review` goes, since it is now the one review path. `test/hook/communication.test.ts`: the cue's
    line from the record with a task of no pointer, and none for a record of no ticket though the task names one.
    `test/cli/old-names.test.ts`: `--role` and `--review` with their `next`, the removed roles as spawn's first word.
13. **The gate's failure (`ticket.md` → Decisions, 2026-12-08).** The gate failed `test/cli/land-refusals.test.ts`
    "BAD_NOTE: land --note of more than 120 words …": its snapshot before the land held the worker's `.lock`, and the one
    after it did not. Every plant worker is F001's now, so its done end starts a criteria run; the runner writes the
    run's outcome under the job's lock and releases the lock after (`executeRun`, `src/job/criteria-runs.ts`), and
    `waitJob` returns once it reads the outcome. No land code changed. The fix is a wait in the tests:
    - `test/plant.ts`: `lockReleased(plant, id, signal, options)` waits, through `until`, until the job folder holds no
      lock, with `waitJob`'s `cwd` option for a workspace's job; `waitJob`'s comment points to it. It replaces the copies
      of the same wait: spawn's `candidateWorker`, the review test's `ticketWorker` and two inline waits of
      `test/cli/spawn.test.ts`, and the `within` of 10 s in `settled` of `test/cli/old-names.test.ts`, which now takes the
      test's signal.
    - `test/cli/land-refusals.test.ts`: `done` is async and waits through `lockReleased`, so each of its 14 tests waits
      before it snapshots, BAD_NOTE among them. `landable` is no such wait: `passedAt` writes nothing once the runner's
      run passed at the tip.
    - The same wait where another test snapshots after a done worker with no write of that job's record in between:
      `test/cli/continue.test.ts` (JOB_AGENT_FOLDER, NO_PUBLISHED_COPY, REMOVED of `--label`, MODULE_OFF of a workspace
      job, LIVE_CONTINUATION, MAX_JOBS, BAD_DATA of a damaged registration), `test/cli/abandon.test.ts`
      (ABANDON_BRANCH_LACKS_WORK, NO_UNLANDED_WORK), `test/job/landing.test.ts` (LAND_CANCELLED),
      `test/cli/land.test.ts` (both TICKETS_UNCOMMITTED), `test/registry.test.ts` (the T-04 project, before its folders
      turn read-only), and `test/s1-spawn.test.ts`, whose tests share one plant, after the three done jobs that come
      before tests comparing its snapshots. A test whose next step writes the job's record (abandon, land,
      `editRecord`) takes the lock there, and a test that compares only `spec/` and the tree's status (land's
      HOOK_REJECTED, LOCK_TIMEOUT) reads no lock, so neither needs the wait.

## Proof

Run from the repository root on 2026-12-08, after the last edit:

- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings src/ hook/ test/ adrian-rebuild` → exit 0, 444 files.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `node --test --test-timeout=240000 test/cli/spawn.test.ts test/hook/communication.test.ts test/cli/old-names.test.ts
  test/job/spawning.test.ts test/runtime/context-message.test.ts` (AC-1–AC-5) → exit 0, 298 tests, 298 pass.
- `node --test --test-timeout=240000 test/cli/continue.test.ts test/runtime/wrapper.test.ts test/s9-housekeeping.test.ts
  test/cli/land.test.ts test/cli/status.test.ts test/s1-spawn.test.ts test/cli/sweep.test.ts test/cli/stop.test.ts
  test/job/criteria-runs.test.ts test/s4-steering.test.ts test/plant.test.ts test/job/landing.test.ts` → exit 0, 322
  pass.
- `node --test --test-timeout=240000 test/cli/land-refusals.test.ts test/cli/ask.test.ts test/cli/abandon.test.ts
  test/runtime/pruning.test.ts test/runtime/job-setup.test.ts test/job/filing.test.ts test/cli/old-hosted.test.ts
  test/runtime/launcher.test.ts test/project/main-guard.test.ts test/job/continuation.test.ts test/cli/ticket.test.ts
  test/parser.test.ts test/group-extensions.test.ts test/outcome.test.ts test/s2-herdr.test.ts
  test/job/land-conditions.test.ts test/job/steer-delivery.test.ts` → exit 0, 359 pass.
- `node --test --test-timeout=240000 test/s3-finish-wake.test.ts test/cli/migrate.test.ts test/s8-groups.test.ts` →
  exit 0, 92 pass.
- `node --test --test-timeout=240000 test/structure.test.ts test/registry.test.ts test/references.test.ts
  test/templates.test.ts test/limit-registry.test.ts test/help.test.ts test/config.test.ts test/boundary.test.ts` →
  exit 0, 234 pass.
- AC-8's Biome command is covered by the run above (its files are a subset).

After the gate's fix (Done 13), run from the repository root on 2026-12-08, after its last edit:

- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings src/ hook/ test/ adrian-rebuild` → exit 0, 444 files.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- `node --test --test-timeout=240000 test/cli/land-refusals.test.ts`, the gate's failing file, twice alone → exit 0
  each, 39 tests, 39 pass.
- `node --test --test-timeout=240000 test/cli/land-refusals.test.ts test/job/landing.test.ts
  test/cli/continue.test.ts test/cli/abandon.test.ts test/cli/land.test.ts test/registry.test.ts
  test/s1-spawn.test.ts test/cli/old-names.test.ts` → exit 0, 259 tests, 259 pass.
- `node --test --test-timeout=240000 test/cli/spawn.test.ts` → exit 0, 108 tests, 108 pass.
- The two commands above as one run, every changed test file at once, as the gate's load → exit 0, 367 tests, 367
  pass.
- `node --test --test-timeout=240000 test/structure.test.ts` (the comment scan of the new comments) → exit 0, 84 tests,
  84 pass.

The main session's runs (D-161 (a)): AC-7, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-181.gate` → exit 1 after the first implementer (3462 tests, 1 fail: the BAD_NOTE test's
snapshot and the criteria run's lock, `ticket.md` → Decisions, 2026-12-08), then exit 0 after the fix (3462 / 3462
tests, and the tools' 800 / 800); AC-6 → exit 0 (`## Fails before`).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-181.fails test/cli/spawn.test.ts
test/hook/communication.test.ts` → exit 0 ("fail at HEAD (exit 1)"), the main session's run before review round 1:
84 tests, 81 pass, 3 fail, each for the expected reason:

- `test/cli/spawn.test.ts`: the file, at load (`SyntaxError`: HEAD's `src/job/spawning.ts` exports no
  `LEAD_HEADING`), so its new tests did not run at HEAD one by one; HEAD has no ticket-number form of `limen spawn`,
  which each of them calls.
- `test/hook/communication.test.ts`: "A-077: a job's turn cue is its audience line, the ticket line of its record …"
  (HEAD gives no `Ticket:` line when the task names no ticket) and "a job whose record holds no ticket gets no ticket
  line in its turn cue, though its task names one" (HEAD reads the ticket from the task).

## Deviations

1. **A group's member keeps its task words.** A team coordinator's spawn (a member's environment) of a worker is
   `limen spawn worker "<task>"`, and of a review `limen spawn reviewer --branch <team branch> "<task>"`, since the
   group module's forms are R-077's and Decision (4) keeps group teams on their own path; the group packet's line and
   `test/s8-groups.test.ts`, `test/group-extensions.test.ts` use that form.
2. **`--branch` of a ticket's reviewer refuses** with the new usage code `TICKET_BRANCH` (exit 2, `next` the same spawn
   without it): Limen finds the branch a reviewer reviews (Decision (2)), and a second source could name another
   ticket's job. A worker keeps `--branch`, guarded by `UNLANDED_WORK` as before.
3. **A `needs-decision` worker is no takeover:** a worker of its ticket refuses with `UNLANDED_WORK` as R-068 made it,
   since the owner's answer continues that job.
4. **Step 1, step 6 and Recovery of the manual** changed beside steps 2 and 5, since their spawn forms refuse now;
   the change removes words (T-09).
5. **`templates/modules/research/manual.md`** names `limen spawn researcher` and `limen spawn judge` in place of the
   removed `--role`; the module's own forms stay R-078's.
6. **Land's review `next` is null for a job of no ticket**, since only a number names a reviewer's spawn;
   `test/cli/land-refusals.test.ts` makes three hand jobs the plant ticket's to keep the new form under test.
7. **`spawn` is not marked `irreversible`:** a spawn makes a new job each run by design; the planned ticket's move it
   holds is `ticket start`'s operation, whose run-again and loses-nothing tests stand.
8. **The gate fix's wait (Done 13)** is `lockReleased`, never `landable`, which the Decision offers as the other way:
   `landable` writes nothing to the job's folder once the runner's run passed at the tip, so it waits for no lock. The
   Decision's "every other test that snapshots after `done(…)`" is read as every test that snapshots after a done
   worker, in any file, since the race is the same; this adds the wait in six files beside `land-refusals.test.ts`.

## Open points

1. `docs/seat/agent-setup.md:221` and `docs/seat/README.md:23` still show a smoke job as `limen spawn --detached
   "…"`, which now refuses with `TICKET_ROLE_TASK`; a seat smoke job needs a ticket, a deployment step's choice outside
   this ticket's docs (R-085 or the deployment ticket).
2. A worker spawn now runs its ticket's criteria at its done end in every plant test, since the plant's workers are
   F001's: each such test waits for that run through `waitJob`, and tests that compare snapshots after a done job wait
   for the runner's lock (`lockReleased`, Done 13). The wait is per test, as the Decision of 2026-12-08 says, so a new
   test that snapshots after a done worker needs it too, or it fails now and then.
3. A wait in `waitJob` itself would close that class for every caller: its waiter could also wait while the job
   folder's lock names a live process, after the run's outcome. It is not done here, since the Decision chose the wait
   per test, and it changes the wait of every plant test, which only the full gate shows.
4. **Removed forms in two templates** (`review.md`, round 1, note 2): `templates/modules/group/manual.md:2` ("never use
   `spawn --role coordinator`") and `templates/spec/workspace.md:3` (`limen spawn --repo <directory>`, no role word);
   for R-182 (D-092).
5. **`SpawnRequest.role`** (`review.md`, round 1, note 3): set by no caller now, still read by `askedSubject`; for R-182,
   which rewrites the task building of `src/job/spawning.ts` (D-092).
6. **A damaged record and the turn cue** (`review.md`, round 1, note 5, accepted): `jobTicket` reads the record, which
   throws on damage, so a damaged record breaks every turn cue of its job.
7. **Land's review `next`** (`review.md`, round 1, note 6, accepted): `limen spawn reviewer FNNN --head <tip>` reviews
   the ticket's newest finished worker; with a newer one holding unlanded work it refuses (REVIEW_HEAD_MOVED).

## Unmeasured

- The coordinator's use of the new form on the seat, owner touchpoints per landed ticket: `unmeasured`, M-05 and M-08.
- The coordinator's context message size on the seat: `unmeasured` there, M-01; the budget test (M-13) passes here.
