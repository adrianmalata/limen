<!-- PL: Ticket R-208 (etap 8, ostatnia delegowana część podziału R-077 według D-254): grupa bierze trasy zespołów
z klucza `team` pliku `routes.json` opublikowanej kopii, czyli listy tras, po jednej na zespół; flaga `--team` znika
(exit 2 z `next` `limen group start <folder>`). Rola zespołu w tabeli ról i w rekordach nazywa się `team` zamiast
`coordinator`, a stare rekordy i przebiegi z `coordinator` nadal się czytają. Fikstura grup włącza moduł grup,
zapisuje listę `team` i drukuje kroki na seacie: koordynatora projektu startuje narzędzie roota, a on wydaje nową
formę startu grupy (Decyzja 4, po BLOCKED implementera). Bierze też trzy uwagi rundy 3 R-206 o odczycie pliku
przebiegu, rekordu zadania końcowego i `limen migrate`. Stan: zamknięty 11.12, recenzja PASS w rundzie 3 (Decyzje 4–10). -->

# R-208 Groups take their teams' routes from `routes.json`, a team's role is named apart from the coordinator, and the fixture runs

## Problem

- A-030 (Decision): every route comes from `routes.json`, the owner's file (T-03). T-18: one word per thing;
  `coordinator` names only the owner-facing coordinator. T-37: a removed form exits 2 with its `next`.
- D-254 (1): "R-208 (M, after R-206) groups take their teams' routes from `routes.json`, a team's role is named apart
  from the coordinator, and the fixture runs". (2): "routes in one `routes.json` key holding a list of routes, one per
  team, as D-251 (2) does for the researchers (A-030's one key per role), and `--team` exits 2 with the `next` `limen
  group start <folder>` (T-18 Migration); the team role's identifier `team`, the key's own word".
- The notes of `## Tickets` that D-254 (1) gives to R-208 (the inventory's §0.2): "groups keep `--team
  ENGINE:PROVIDER/MODEL:THINKING` until R-077 rewrites the group module, which carries A-030's "groups take the route
  from the file" (with keys of their own in `routes.json`, none named `coordinator`, which there is the owner-facing
  coordinator). `GROUP_ROUTE` left with R-152 (its Decision 7): a group's job takes its team's recorded route from the
  run" (R-152 Decision 3, D-210); and "`bin/limen-group-fixture.mjs` prints no `LIMEN_JOB_AGENT_DIR`, so its `group
  start` refuses `JOB_AGENT_FOLDER` on a host without `/opt/limen-engine/pi-agent`, and it switches no group module on,
  so `limen group start` refuses `MODULE_OFF`; its printed lead has never run with a real Pi […] the fixture serves
  only R-077's rewrite of groups, which mends it" (R-048 OP 3, R-130 OP 3, R-132 OP 4).
- The inventory's §5 (migration, as D-254 (3) adopts it): old records keep `role: "coordinator"` with `group` set, and
  the record's `role` is free text, so they still read; the roles table needs a read-time mapping so that `limen show`,
  `stats` and `migrate` read them, with no record version raise (D-079); the new key is needed only with groups on, and
  a start without it refuses, naming the file and the field (A-030); `--team` gets an old-names entry (exit 2,
  `test/cli/old-names.test.ts` as precedent).
- R-206 `outcome.md` → Open points, review round 3, notes 1-3 (D-092: "R-208, the next group ticket, may take them"):
  "(1) proven: the run file's read in the `group` header (`readRunSync`, `src/job/group-cabinet.ts`, a plain
  `readFileSync`) passes a read error that is not ENOENT (ENOTDIR, EISDIR, EACCES) up raw, which `unlessRunUnread` and
  `observeProjectWakes` rethrow and the sweep's catch swallows, so the later project wakes and `updateStatus` stop with
  no log line […]; and a FIFO at `run.json` blocks the coordinator's process, since the read follows no `READ_FLAGS`
  and has no byte bound; (2) observed: the final job's record read (`finalJobEnd`, `unlessDamaged`) turns only
  BAD_DATA into no record, so NOT_MIGRATED takes the same path; (3) observed: `limen migrate`'s `groupLines` names a
  run file that does not read only for a LimenError, so EISDIR or EACCES on `run.json` aborts the whole run, the dry
  run too."
- Today at `a47f5e61`: `src/job/group-control.ts` parses `--team ENGINE:PROVIDER/MODEL:THINKING` once per team
  (`teamRouteFlag`, `groupStartOptions`, `GROUP_START`, `INVALID_TEAM`) and names teams `team-1`… by the flags' order
  (`groupSettings`); `src/project/routes.ts` `ROUTE_ROLES` (no group key) and `routeIn` (one entry a role, with
  `timeout`); `src/runtime/roles.ts` `JOB_ROLES` holds `{ name: "coordinator", module: "group", … }` with the preamble
  `templates/coordinator.md`; `src/runtime/context-message.ts` `GROUP_TEAM` names that role "group team" "until
  R-077"; `GroupMember.role` is `"coordinator" | "worker"` (`src/job/group-cabinet.ts`, `src/job/spawning.ts`), read at
  `continuation.ts`, `finalize.ts`, `group-cabinet.ts`, `group-control.ts`, `group-packet.ts` and `group-rounds.ts`;
  `bin/limen-group-fixture.mjs` prints a lead started by hand with `--team` flags.

## Change

1. **Routes** (`src/project/routes.ts`): a key `team` holds a list of routes, each `provider`, `model`, `thinking`
   (the group's `--timeout` is its time limit, so an entry has none); one reader of a list entry, which R-202 reuses for
   the researchers' list (D-251 (2), T-25); a missing key, an empty list or a bad entry refuses `ROUTE_MISSING` naming
   the file and the field, with the owner's request as `next`, as a role's entry does.
2. **Group start** (`src/job/group-control.ts`): the teams are the list's entries in order, `team-1`…; the run records
   each team's route as today (`routes`), so a member's job and its workers keep taking it from the run (R-152
   Decision 7); `teamRouteFlag`, `INVALID_TEAM` and the `--team` flag of the registry go; `GROUP_START` and the help
   say the new form.
3. **The old form** (`src/old-names.ts`, T-37): `limen group start <folder> --team …` exits 2 with `next` `limen group
   start <folder>` built from its words (`NextOf`), saying the routes come from `routes.json`'s `team` key.
4. **The team role** (T-18): the role `coordinator` of `JOB_ROLES` becomes `team`, its preamble by `git mv` of
   `templates/coordinator.md` to `templates/team.md` with no word changed (the texts are R-077's); `GroupMember.role`
   becomes `"team" | "worker"`; every reader above follows; `GROUP_TEAM` and its "until R-077" go. A record whose role is
   `coordinator` with `group` set, and a run file whose member's role is `coordinator`, read as `team` through one
   mapping in the record and run readers, so `limen show`, `stats` and `migrate` count them as before.
5. **The fixture** (`bin/limen-group-fixture.mjs`): its project's published limits switch the group module on, its
   routes file holds a `team` list of three routes, it prints `LIMEN_JOB_AGENT_DIR` with the engine install's job agent
   folder of the test install, and its printed lead is the project's registered coordinator, started as R-206 makes a
   lead, with `limen group start <feature> --detached --timeout 30m --rounds draft,critique,final`.
6. **The run file's and the final job's reads** (R-206 round 3, notes 1-3): `readRunSync` (`src/job/group-cabinet.ts`),
   through which the run reader with the role mapping of Change 4 goes, opens `run.json` with the guarded flags of a
   record's read (`O_NOFOLLOW|O_NONBLOCK`), a regular file within a byte bound, and gives any read error but ENOENT as
   a typed error naming the file, which the `group` wake's header turns into its `gone` with a log line, so the later
   wakes and `updateStatus` go on; `finalJobEnd` (`src/project/project-wake.ts`) takes NOT_MIGRATED as it takes
   BAD_DATA; `limen migrate`'s `groupLines` (`src/job/migration.ts`) names a run file that does not read, whatever
   the error, and goes on with the next.
7. **Docs**, each sentence true at this commit (D-121): `docs/groups.md` (the start form, the `team` key, the role),
   `docs/setup.md` → Routes file (the `team` key) and the old names' list of `docs/commands.md`.
8. **Tests first**, failing at `HEAD` (T-28 (4)), each named after its subject (T-29): `test/project/routes.test.ts`
   (the list's reads and refusals); `test/cli/group.test.ts` (a start takes its teams from the file; without the key
   it refuses `ROUTE_MISSING`); `test/cli/old-names.test.ts` (`--team` exits 2 with the `next`, which runs);
   `test/runtime/roles.test.ts` and `test/runtime/context-message.test.ts` (the role `team`, its goldens);
   `test/cli/migrate.test.ts` (an old team record with role `coordinator` and an old run file read, show and count as
   `team`); `test/bin/limen-group-fixture.test.ts` (the fixture's module switch, `team` list,
   `LIMEN_JOB_AGENT_DIR` and start form); `test/project/project-wake.test.ts` (a folder and a FIFO at `run.json` give the
   `group` wake's `gone` and the next wake is still delivered; a NOT_MIGRATED final record reads as none); and in
   `test/cli/migrate.test.ts` a run file that is a folder is named and the dry run goes on.
9. **The rebuild's size tool's test** (`adrian-rebuild/tools/test-context-size.mjs`, by the main session, since a
   reserved path is no implementer's, D-015; Decision 7): the newest ref's rows name the role `team` beside the other
   job roles; the older ref's keep `group team (\`coordinator.md\`)`.

## Out of scope

- The prompt texts of the team and the member, and the synthesis rule's section (R-077, R-078); the lead's wake and
  hook (R-206); a member's hold (R-207).
- A real Pi run of the fixture's group: seat step 8.1 (T-28 (5)).

## Acceptance

- AC-1: `node --test test/project/routes.test.ts test/cli/group.test.ts test/cli/old-names.test.ts test/project/project-wake.test.ts` → exit 0.
- AC-2: `node --test test/runtime/roles.test.ts test/runtime/context-message.test.ts test/cli/migrate.test.ts test/bin/limen-group-fixture.test.ts test/help.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings bin src/job src/project src/runtime src/old-names.ts test` → exit 0.
- AC-5: `git grep -n -e "teamRouteFlag" -e "INVALID_TEAM" -e "until R-077" -- src bin` → exit 1.
- AC-6 (judgment): no group start takes a route from a flag or an environment variable; `coordinator` names no job
  role in `src/`; an old team record and an old run read as the role `team`.

## Migration

The old CLI form's refusal (Change 3, with its test); old records and run files read through the one mapping (Change
4), with a fixture test; the routes file needs the `team` key only with the group module on, which is off on the seat
(G1.10), and its absence refuses a start naming the file and the field, whose `next` is the owner's request.

## Risk

- A project that switches groups on without the `team` key cannot start a group until the owner adds it: the
  refusal names the file, the field and the request.

## Rollback

`git revert $(git log --format=%H --grep='^R-208:' adrian-rebuild)`; the role `team` in records written after it reads
as an unknown role before it, so the revert runs with no group run open (D-079).

## Decisions

Settled by `limen-rebuild-106` on 2026-12-11 under D-183, D-186 and D-254, each Adrian's to overturn:
1. A `team` entry has no `timeout`: a team's job runs on the group's deadline (`--timeout`, A-075), so a second time
   limit would never decide.
2. The team's preamble file is renamed with the role (`templates/team.md`), its words unchanged, so the role's name and
   its file's agree (T-18) while the texts stay R-077's.
3. R-206's review round 3, notes 1-3, go here (D-092), since this ticket rewrites the run file's reader for the role
   mapping and `limen migrate`'s count of groups; the steer of a held team job (R-207 `outcome.md` → Open points) is
   R-213's, a ticket of its own on `hook/steering.ts` (D-258).

Settled by `limen-rebuild-107` on 2026-12-11 under D-183 and D-186, after the implementer's `BLOCKED` on Change 5,
each Adrian's to overturn:
4. **The fixture's lead** (amends Change 5): the lead the fixture prints is the project's coordinator started by
   root's start tool on the seat. Since R-206 a group's lead is the project's registered coordinator (A-033), which
   only the start tool registers (`seat/coordinator.ts:139`, the one caller of `registerCoordinator`), and which gets
   no `LIMEN_*` name (`coordinatorEnvironment`, D-179 (4)); every start needs the project's published copy, which the
   owner channel makes only for a repository that root's entries name (D-117 (3)). So a lead started by hand refuses
   `NOT_COORDINATOR`, no export reaches the start tool's lead, and the fixture cannot run on a laptop.
   - The fixture prints no `LIMEN_*` export. `LIMEN_JOB_AGENT_DIR` was removed by R-127 (`src/config.ts:258-262`,
     `kind: "removed"`), and Change 5's mention of it came from a note older than that removal.
   - It prints no Pi started by hand.
   - It commits `limits.json` with the group module on and `routes.json` with a `team` list of three routes.
   - It prints three things, in order. First, the seat steps it cannot take itself: a remote, root's owner entries
     and the owner channel's install, each by its section of `docs/setup.md`. Second, the start tool's command
     (`COORDINATOR_START`). Third, the coordinator's `limen group start <feature> --detached --timeout 30m --rounds
     draft,critique,final`.
   - R-206 supersedes R-130 Decisions 2 and 5 (a lead started by hand, with the candidate's hooks and the test
     exports). The fixture's tests are rewritten for the new output, the hooks test and the exports test among them.
   - Whether the fixture is used at all is decided at gate 5.8, with seat step 8.1.

   Rejected: (b) a test-mode registration path in `bin/`, which the start tool's checks do not guard (A-033); (c)
   keeping a lead that refuses `NOT_COORDINATOR`, which leaves D-254 (1)'s "the fixture runs" false.
5. **The old form's `next`** (Change 3): the same `group start` without `--team`, keeping every other flag it was
   given (`--rounds`, `--workers`, `--timeout`, `--extension`, `--team-extension`), as the removals of `land --yes` and
   `ticket new --lane` do; with no other flag it is exactly `limen group start <folder>`.
6. **One more reader** (Change 4): `src/picture/activity.ts` `groupRuns` parses `run.json` itself and compares
   `member.role === "coordinator"`; it reads through Change 4's one mapping, as every other reader does (T-25).
7. **The size tool's test** (Change 9, the implementer's open point 1): with `templates/team.md` a job role's preamble,
   `context-size.mjs` reports the row `team` between `reviewer` and `worker` at the working tree, while
   `test-context-size.mjs` expected `group team (\`coordinator.md\`)` there, so 3 of its 6 tests failed. The tool is
   right, since `GROUP_ROLES` still names the older refs' `coordinator.md`. The test's rows change, not the tool.
8. **The main session's gate after `DONE`** (2026-12-11, protocol step 4; `node adrian-rebuild/tools/gate.mjs --out
   node_modules/.rebuild-review/R-208.gate` → exit 1, 3959 / 3961, tools 840 / 840). Two tests outside Change 8's list
   still expect the old role; fix both expectations, not the code:
   - `test/hook/communication.test.ts:280` ("the coordinator's context message names an unknown role and an unknown
     field of the published routes file in a part of its own"), at `:303`: the part now reads `- scout: expected one
     of the roles coordinator, worker, reviewer, researcher, judge, quality or team, got {"model":"m"}`, where the
     test expects `… judge or quality, got …`.
   - `test/project/modules.test.ts:70` ("every role of the role table that belongs to a module and that an engine runs
     has its template in templates/"): actual `['team', 'group']`, expected `['coordinator', 'group']`.

   Also, `adrian-rebuild/tools/test-context-size.mjs` is the main session's (Change 9), done: leave it.
9. **Review round 1's findings to fix** (`review.md` → Round 1, findings 1–4; the round-2 fixes):
   1. `docs/commands.md:17`, the exit-code table's usage row, gives `BAD_ENGINE` as an example of a value a command
      cannot take. Since this change removed `resolveSpawnEngine` and the registry's entry, no command gives
      `BAD_ENGINE`. Name an example code that a command still gives. The same row's "a removed command, flag, engine
      or role on the command line (`REMOVED`)" is also false: `refuseRemovedEngine` is now called only for a record
      (`src/runtime/engine.ts:60`). Every sentence of the row must be true at this commit (D-121). If the
      command-line `source` of `refuseRemovedEngine` is now dead, remove it (T-25).
   2. `test/project/project-wake.test.ts`, the test "the group wake has no header for a run file that is a folder or
      a FIFO…": its FIFO half has a writer (`printf x > fifo`), so a plain blocking read at HEAD would also give
      GROUP_RECORD. Make the FIFO have no writer, so that a blocking read hangs and the test fails by its own time
      limit. That way it proves the no-wait read (T-29).
   3. `src/picture/activity.ts:319` (`groupRuns`, `readFile` of `run.json`) and `src/project/git.ts:78` (`limenRoot`,
      `JSON.parse(readFileSync(…/run.json))`) read the run file through `readRunSync` or `readRun`. That makes true
      the comment on `readRun`: "the one read of a run file (T-25 (1))". A FIFO at `run.json` then blocks no reader
      (R-206 note 1). Each keeps its own behaviour on a run that does not read: `groupRuns` skips it, and
      `limenRoot` refuses as it does today, now with the typed error. Add a test for each change.
   4. `docs/jobs.md:162` ("A reviewer or team coordinator spawn does not wait") and `docs/commands.md:180` ("a group's
      team coordinators work on a candidate") name the team's job without the word `coordinator` (T-18).
10. **Review round 2's findings to fix** (`review.md` → Round 2, findings 1, 2, 4, 5 and 6; the last round of fixes):
    1. `docs/commands.md:29`, the sentence on `REMOVED`'s `next`: add the same `limen group start` without `--team`
       for `group start --team` to the list of removed names whose `next` is built from the words given, so that
       "every other removed name has `null`" holds (D-121).
    2. A test of `GROUP_UNREADABLE` (T-02): a run whose read fails in the file system, such as `.limen/groups/<id>`
       made a file (ENOTDIR). It asserts the exit code 4 and the code at a command that reads the run (for example
       `limen group status <id>`), and it asserts that the `group` wake's header gives its `gone` with a log line
       through `unlessRunUnread`'s branch for that code.
    3. `docs/setup.md:199`, the Routes file's intro: the time limit belongs to every job role but `team`, whose
       entries have none (Decision 1), so that the intro agrees with the section's later bullet.
    4. `validateGroupStart` (`src/job/group-control.ts`): when the feature has an open run (the rerun that
       `GROUP_PARTIAL_START`'s `next` names), the teams and their routes are the run's recorded ones, and the routes
       file is not read; `checkGroupPacket` checks the run's team names. A new start reads the file as now. Test
       first: a partial start's rerun after the team list left the published copy starts the missing teams on their
       recorded routes.
    5. `test/cli/spawn.test.ts` (lines 133, 691, 704, 740, 744, 784, 798, 2233, 2244 and 2258 at the working tree):
       its test names and comments name a team's job without the word `coordinator` (T-18).
