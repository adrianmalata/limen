<!-- PL: Wynik ticketu R-208: grupa bierze trasy zespołów z listy `team` pliku `routes.json` opublikowanej kopii
(ponowny start po częściowym starcie bierze je z przebiegu), `--team` odmawia z exit 2 i `next` tego samego startu bez
flagi, a rola zespołu to `team`, przy czym stare rekordy i przebiegi z rolą `coordinator` czytają się jako `team`
przez jedno mapowanie. Każdy odczyt `run.json` idzie jednym strzeżonym odczytem bez czekania na FIFO, z typowanymi
błędami (nowy kod `GROUP_UNREADABLE`), a fikstura grup drukuje kroki na seacie z leadem startowanym przez narzędzie
roota (Decyzja 4). Bramka sesji głównej zielona (3967/3967, narzędzia 840/840), `fails-before.mjs` z exit 0, recenzja
PASS w rundzie 3 po dwóch rundach poprawek (Decyzje 8–10). Stan: zamknięty 11.12; otwarte punkty to teksty R-077 i
nazwy w dwóch plikach testów. -->


# R-208 outcome

## What was done

- Change 1, routes (`src/project/routes.ts`): a key `team` holds a list of routes, each `provider`, `model` and
  `thinking` and no `timeout` (Decision 1). `ROUTE_LISTS` names each list key with the start that reads it (`team` →
  group), so R-202 adds `researcher` there. `teamRoutes(root)` reads the list of the published copy through
  `routeList`, whose one reader of an entry, `listEntry`, takes its three fields through `routeFields`, the one reader
  of a route's fields that a role's entry (`roleRoute`) now takes too (T-25). A missing file, a text that is no JSON
  object, no `team` key, a value that is no list, an empty list, an entry that is no object and a field that is
  missing or no word each refuse `ROUTE_MISSING` (exit 4), naming the copy's file and the field by its path
  (`team.1.model`, counted from 0 as the boundary module names a list's entry), with the owner's ready
  `limen ask --kind request` in `next`. `ignoredRoutes` names an unknown field of a team entry (`team.1.timeout`) and
  lists `team` among the keys of an unknown key's line (`ROUTE_KEYS`).
- Change 2, group start (`src/job/group-control.ts`, `src/commands/group.ts`, `src/registry.ts`): the teams are the
  list's entries in order, `team-1`…, each recorded in the run's `routes` with the engine `pi`, so a member's job and
  its workers keep taking it from the run (R-152 Decision 7). `teamRouteFlag`, `INVALID_TEAM`, `LEVELS`, `NO_TEAM`,
  `GroupStartRequest.teams` and the registry's `--team` flag went; the registry keeps `--team` as a removed part of the
  schema, its summary is `start one agent per team of routes.json on one ticket; the lead gets the result once`, its
  example `limen group start spec/features/active/F012-demo --rounds draft,critique,final`, and `BAD_ENGINE`,
  `BAD_TEAM` and `NO_TEAM` left its refusals. `GROUP_START` names the new form. `resolveSpawnEngine`
  (`src/runtime/engine.ts`), whose one caller was the flag's parser, went; the start's engine check takes
  `engineProfile`.
- Change 3, the old form (`src/old-names.ts`): `limen group start <folder> --team …` exits 2 with `REMOVED`, the line
  `limen group start --team was removed with teams' routes from the owner's routes file (R-208); …`, and in `next` the
  same start without any `--team`, every other flag kept (Decision 5), built from its words (`groupStartNext`); with no
  folder it names `limen group start --help`. `OldWord` flags may be `repeatable`, so a second `--team`,
  `--extension` or `--team-extension` among the old words parses.
- Change 4, the team role: `JOB_ROLES` holds `{ name: "team", module: "group", …WRITES }`; `templates/coordinator.md`
  moved to `templates/team.md` by `git mv`, no word changed. `TEAM_ROLE` and the one mapping `recordedRole(role,
  group)` live in the record module (`src/job/record.ts`): the record's reader maps `coordinator` with `group` set to
  `team`, and the run's readers map every member's role (`runOf` in `src/job/group-cabinet.ts`, and
  `src/picture/activity.ts` `groupRuns`, Decision 6). `GroupMember.role` is `typeof TEAM_ROLE | "worker"`; the readers
  follow: `continuation.ts`, `finalize.ts`, `group-cabinet.ts`, `group-control.ts`, `group-packet.ts`,
  `group-rounds.ts`, `spawning.ts`, `picture/activity.ts`, `hook/group-peer.ts` and the deadline steer's table
  (`src/runtime/wrapper.ts`). `GROUP_TEAM` and its "until R-077" went: the marker and the role part name `team`.
- Change 5, the fixture (`bin/limen-group-fixture.mjs`, Decision 4): it commits `limits.json` with the group module on
  and `routes.json` with a `team` list of three routes (a Sol and two Opus), prints no export and no Pi started by
  hand, and prints, in order, the three seat steps by their sections of the docs (a remote, root's owner entries, the
  owner channel's install), the start tool's command for the fixture (`COORDINATOR_START <root>`), and the
  coordinator's `limen group start spec/features/active/F001-clamp --detached --timeout 30m --rounds
  draft,critique,final`.
- Change 6, the reads (R-206 round 3, notes 1-3): `readRunSync`, and `readRun` through it, read `run.json` under the
  record module's read rule (`jobFolderFileStart`: `O_NOFOLLOW|O_NONBLOCK`, a regular file with one name) within 1 MiB:
  nothing at the path is `GROUP_NOT_FOUND`/`GROUP_GONE` as before; a file of another kind or size (a folder, a FIFO, a
  link) is `GROUP_RECORD`; any other failure of the file system (ENOTDIR, EACCES) is the new `GROUP_UNREADABLE`
  (environment, exit 4), each naming the file. The `group` wake's header takes all three as its `gone`, whose reason
  names them, so the hook logs it and delivers the next wake. `finalJobEnd` (`src/project/project-wake.ts`) takes
  NOT_MIGRATED as BAD_DATA. `limen migrate`'s `groupLines` catches every LimenError of the read, which every failure of
  the file now is, names the run and goes on.
- Change 7, docs: `docs/groups.md` (the intro, the start form and the `team` key, the team role and the old records,
  the wake of a run file that does not read, the proof setup), `docs/setup.md` → Routes file (the `team` key) and
  `docs/commands.md` (the routes paragraph, the Team groups usage and the removed `--team`).
- Change 8, tests, each named after its subject (list in Proof and Fails before).

### Review round 1 fixes (Decision 9)

1. Finding 1, `docs/commands.md` → the exit-code table's usage row: `BAD_ENGINE`, which no command gives since
   `resolveSpawnEngine` went, leaves the examples, which are now `BAD_DURATION` (`group start --timeout`),
   `REVIEW_NEEDS_BRANCH` and `PIN_WITHOUT_REVIEW` (spawn); the `REMOVED` part says "a removed command, flag or role on
   the command line", since a role is still spawn's first word (`resolvePreamble(…, "argument")`) and no command line
   names an engine. The command-line source of `refuseRemovedEngine` (`src/old-names.ts`) was dead, so it went (T-25):
   the function takes only the name and refuses as a recorded value (exit 1), and its one caller, `engineProfile`
   (`src/runtime/engine.ts`), which reads a job record's engine or a group run's team route's, passes only the name.
   The comment of `removedEngine`, which said a spawn gets the line too, now names that reader. The exit-1 row's "a
   removed engine or role that a job record names" stays true.
2. Finding 2, `test/project/project-wake.test.ts`: the test of a run file that is a folder or a FIFO is two tests, one
   mechanism each (T-29 (3)), over one fixture of two finished groups (`twoFinishedGroups`). The folder's runs in the
   test's process. The FIFO's has no writer, and the two headers are computed in a process of their own
   (`spawnSync` of `projectWakeHeader`) within `NO_WAIT_BOUND_MS`, 30 s: a read that waits on the FIFO blocks the
   process that makes it, so in the test's own process no time limit of the test could fire. At `HEAD` the child is
   killed at the bound and the test fails (Fails before).
3. Finding 3, the two plain reads of `run.json` read through the one read of a run file, so `readRun`'s comment holds
   and a FIFO at the path blocks no reader:
   - `limenRoot` (`src/project/git.ts`), for a group member, reads `readRunSync(root, id)`, as `groupIdentity` reads a
     member's run (source "argument"). It refuses as before, now with the typed error: a run that is not there is
     `GROUP_NOT_FOUND` (exit 2), a damaged one or a file of another kind `GROUP_RECORD` (exit 1), a failure of the file
     system `GROUP_UNREADABLE` (exit 4); before, each was a raw error of the file system or of `JSON.parse`, which no
     code of its own named, and a FIFO blocked the command. The registry's `IN_PROJECT`, the codes of `limenRoot`, declares `GROUP_NOT_FOUND` and `GROUP_RECORD`
     (T-28 (1)). `git.ts` imports `readRunSync` from `src/job/group-cabinet.ts`, which imports `limenRoot` from it; the
     two use each other only inside functions, so the import cycle evaluates.
   - `groupRuns` (`src/picture/activity.ts`) reads `readRun(root, id, "record")`, since a job's record names the
     group, and skips a run whose read gives a typed error, as it skipped a run that did not read; an error that is no
     read's goes up (T-01). A run file that is no JSON is skipped too, as the function's comment said: before, its
     `JSON.parse` threw in the fulfilment handler of a `then` whose rejection handler does not catch it, so the whole
     page read failed. The project root is the folder above `.limen/jobs` (`activityReader`). The run reader maps
     each member's role (`recordedRole`), so `groupRuns`' own mapping went, and its id check is the run reader's
     (`GROUP_ID`, `RECORD_GROUP_ID` skipped).
   - Tests: `test/project/git.test.ts` ("a group member's project root refuses a run file that is a FIFO with no
     writer with GROUP_RECORD, read with no wait") and `test/picture/activity.test.ts` ("the page shows a group member
     with no tree of its group when the run file is a FIFO with no writer, read with no wait"), each calling the module
     in a process of its own within 30 s, as in 2. The tree test of `test/u11-live-activity.test.ts` keeps its jobs and
     its group's run under `.limen/`, as a project does, since the page now finds the run from the project root; it
     passes at `HEAD` and after.
4. Finding 4: `docs/jobs.md` → Finished jobs says "A reviewer's spawn and a group's team job do not wait, since each
   works on a candidate.", and `docs/commands.md` → Unlanded work first "A review spawn and a group's team jobs work on
   a candidate and start anyway." (T-18).

### Review round 2 fixes (Decision 10)

1. Finding 1, `docs/commands.md` → the final line's `next` after `REMOVED`: the list of removed names whose `next` is
   a fixed command or one built from the words given now names "the same `limen group start` without `--team` for
   `group start --team`". It also names the seven other removed names whose `next` is not null and that the list lacked
   at `HEAD` already: `limen spec fix` for `keeper`, the role `keeper` and `board --write`, `limen group share` with the
   words given for `group publish`, `limen spawn` with the role as its first word for `spawn --role` and
   `spawn --review`, and the same `limen ticket new` without the flag for `ticket new --lane`. Without them "every
   other removed name has `null`" would still be false (Deviation 15). The list now matches every entry of
   `OLD_NAMES`, `OLD_FLAGS`, `OLD_ROLES` and `OLD_ENGINES` (`src/old-names.ts`) whose `next` is not null, as a script
   in the session's scratchpad listed them, and the `NEXTS` table of `test/cli/old-names.test.ts`.
2. Finding 2, `GROUP_UNREADABLE` (T-02): two tests, one mechanism each (T-29 (3)), of code this ticket wrote:
   - `test/cli/group.test.ts` "GROUP_UNREADABLE: group status of a run whose folder is a file exits 4, names the run's
     file, and leaves the snapshot identical": with `.limen/groups/unreadable-group` a file, `limen group status
     unreadable-group` from the registered lead exits 4 with `{"class":"environment","code":"GROUP_UNREADABLE",
     "next":null}`, its line `the run file <root>/.limen/groups/unreadable-group/run.json of group unreadable-group
     cannot be read: ENOTDIR: not a directory, open '…'`, and the snapshot is unchanged.
   - `test/project/project-wake.test.ts` "the group wake has no header for a run whose folder is a file, which reads
     as GROUP_UNREADABLE, its reason names that code, and the next group's wake keeps its header": the read of that
     run throws `GROUP_UNREADABLE`, the wake's header is undefined (its `gone`, which the hook writes as the line `the
     group wake of … is not delivered: <reason>` in the wake folder's log), the reason names `GROUP_UNREADABLE`, and
     the next group's wake keeps its header. With `GROUP_UNREADABLE` taken out of `unlessRunUnread`'s list for a trial
     run, the test failed with the raw `LimenError` (`the run file … cannot be read: ENOTDIR …`); the list was then put
     back as it was, so this test proves that branch.
3. Finding 4, `docs/setup.md` → Routes file: the intro gives a time limit "for every job role but `team`, whose entries
   have none", as the section's `team` bullet says (Decision 1).
4. Finding 5, `validateGroupStart` (`src/job/group-control.ts`): the check for the feature's open run now comes
   before the routes file. When there is an open run, as in the rerun that `GROUP_PARTIAL_START`'s `next` names, the
   teams and their routes are the run's own, recorded at its first start. The team jobs take them from the run
   (R-152 Decision 7), so the start does not read the routes file. `checkGroupPacket` checks the run's team names.
   Only a start that would record a new run reads the team list (`groupTeams(teamRoutes(root))`), as before.
   `groupSettings` keeps the checks of `--rounds`, `--workers` and `--timeout`, which it still runs for a rerun as
   before, and the team list moved to `groupTeams`. The limit registry still names `groupSettings` as the place of
   `group-reserve-seconds`. Test first: `test/cli/group.test.ts` "group start run again after GROUP_PARTIAL_START,
   with no team list in the published routes file, starts the team left on its recorded route" (Fails before). The
   docs say it (D-121, Deviation 17).
5. Finding 6, `test/cli/spawn.test.ts`: the seven test names say "a team job's" for "a team coordinator's". The
   comments above `TEAM_RUN_JOB`, `teamRun` and `teamReview` name the team's own job. `teamRun`'s fixture keeps the
   member role `coordinator`, which its comment now explains: a run before R-208 names the role so, and the run's
   reader takes it as `team`. The identifiers changed too (Deviation 16).

## Proof

From the repository root, after the change (D-161 (a): the tests of the scope, `tsc`, `check.mjs` and Biome; the full
gate is the main session's):

| Command | Exit | Result |
|---|---|---|
| AC-1 `node --test test/project/routes.test.ts test/cli/group.test.ts test/cli/old-names.test.ts test/project/project-wake.test.ts` | 0 | 160 / 160 pass |
| AC-2 `node --test test/runtime/roles.test.ts test/runtime/context-message.test.ts test/cli/migrate.test.ts test/bin/limen-group-fixture.test.ts test/help.test.ts` | 0 | 166 / 166 pass |
| AC-3 `npx tsc --noEmit` | 0 | no output |
| AC-4 `npx biome check --error-on-warnings bin src/job src/project src/runtime src/old-names.ts test` | 0 | 317 files, no fixes |
| AC-5 `git grep -n -e "teamRouteFlag" -e "INVALID_TEAM" -e "until R-077" -- src bin` | 1 | no line |
| `node --test test/s8-groups.test.ts test/group-extensions.test.ts test/cli/continue.test.ts test/cli/spawn.test.ts test/s1-spawn.test.ts test/cli/stats.test.ts test/cli/show.test.ts test/cli/old-hosted.test.ts` | 0 | 288 / 288 pass |
| `node --test test/structure.test.ts test/registry.test.ts test/templates.test.ts test/references.test.ts test/limit-registry.test.ts test/config.test.ts test/runtime/hook-set.test.ts test/project/leftovers.test.ts test/job/group-cabinet.test.ts test/job/group-packet.test.ts test/job/group-control.test.ts test/job/group-rounds.test.ts test/job/finalize.test.ts test/hook/group-peer.test.ts test/u11-live-activity.test.ts test/job/record.test.ts` | 1, then 0 | 368 / 369, then `test/registry.test.ts` alone 55 / 55 after the fix below |
| `node --test test/runtime/wrapper.test.ts` (with roles, context message, fixture and help) | 0 | 125 / 125 pass |
| `node --test test/rewrite-references.ts` | 0 | 116 / 116; rewrote the two team goldens only (marker and role heading) |
| `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |
| `node --test adrian-rebuild/tools/test-context-size.mjs` | 1 | 3 / 6 fail: Open point 1 |
| After the main session's gate (Decision 8): `node --test test/hook/communication.test.ts test/project/modules.test.ts` | 0 | 113 / 113 pass |
| After Decision 8's fix: `npx tsc --noEmit` | 0 | no output |
| After Decision 8's fix: AC-4 `npx biome check --error-on-warnings bin src/job src/project src/runtime src/old-names.ts test` | 0 | 317 files, no fixes |
| Round 2 (Decision 9): `node --test test/project/git.test.ts test/picture/activity.test.ts test/u11-live-activity.test.ts test/project/project-wake.test.ts` | 0 | 63 / 63 pass |
| Round 2: `node --test test/project/git.test.ts test/picture/activity.test.ts test/u11-live-activity.test.ts test/project/project-wake.test.ts test/cli/old-names.test.ts test/help.test.ts test/job/finalize.test.ts test/spec/acceptance.test.ts test/cli/show.test.ts test/picture/serve.test.ts test/job/group-cabinet.test.ts test/hook/wake.test.ts` | 0 | 271 / 271 pass |
| Round 2: AC-1 | 0 | 161 / 161 pass |
| Round 2: AC-2 | 0 | 166 / 166 pass |
| Round 2: `node --test test/structure.test.ts test/registry.test.ts test/references.test.ts test/templates.test.ts test/config.test.ts` | 0 | 167 / 167 pass |
| Round 2, after `IN_PROJECT`: `node --test test/registry.test.ts test/help.test.ts test/structure.test.ts test/s8-groups.test.ts test/group-extensions.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts test/hook/group-peer.test.ts test/job/group-control.test.ts test/job/group-packet.test.ts test/job/group-rounds.test.ts test/job/group-cabinet.test.ts test/cli/stats.test.ts test/cli/status.test.ts test/cli/show.test.ts test/picture/serve.test.ts test/cli/steer.test.ts test/cli/stop.test.ts` | 0 | 520 / 520 pass |
| Round 2: AC-3 `npx tsc --noEmit` | 0 | no output |
| Round 2: AC-4 `npx biome check --error-on-warnings bin src/job src/project src/runtime src/old-names.ts test` | 0 | 317 files, no fixes |
| Round 2: `npx biome check --error-on-warnings bin src/job src/project src/runtime src/picture src/old-names.ts src/registry.ts test` | 0 | 328 files, no fixes |
| Round 2: AC-5 `git grep -n -e "teamRouteFlag" -e "INVALID_TEAM" -e "until R-077" -- src bin` | 1 | no line |
| Round 2: `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| Round 2: `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |
| Round 3 (Decision 10): `node --test --test-name-pattern="with no team list in the published routes file, starts the team left" test/cli/group.test.ts`, before the fix | 1 | 0 / 1: Fails before |
| Round 3: `node --test test/cli/group.test.ts` after the fix, before the `GROUP_UNREADABLE` test | 0 | 58 / 58 pass |
| Round 3: `node --test --test-name-pattern="GROUP_UNREADABLE" test/project/project-wake.test.ts`, with `GROUP_UNREADABLE` taken out of `unlessRunUnread`'s list, then put back | 1, then 0 | 0 / 1, then 1 / 1 |
| Round 3: `node --test test/project/project-wake.test.ts test/help.test.ts test/limit-registry.test.ts test/project/owner-files.test.ts test/cli/init.test.ts test/research/sources.test.ts test/structure.test.ts test/registry.test.ts test/references.test.ts` | 0 | 262 / 262 pass |
| Round 3: `node --test test/cli/group.test.ts test/cli/old-names.test.ts test/project/routes.test.ts` | 0 | 123 / 123 pass |
| Round 3: `node --test test/s8-groups.test.ts test/group-extensions.test.ts test/job/group-control.test.ts test/job/group-cabinet.test.ts test/bin/limen-group-fixture.test.ts` | 0 | 26 / 26 pass |
| Round 3: `node --test test/cli/spawn.test.ts` | 0 | 127 / 127 pass |
| Round 3: AC-1 | 0 | 164 / 164 pass |
| Round 3: AC-2 | 0 | 166 / 166 pass |
| Round 3: AC-3 `npx tsc --noEmit` | 0 | no output |
| Round 3: AC-4 `npx biome check --error-on-warnings bin src/job src/project src/runtime src/old-names.ts test` | 0 | 317 files, no fixes |
| Round 3: AC-5 `git grep -n -e "teamRouteFlag" -e "INVALID_TEAM" -e "until R-077" -- src bin` | 1 | no line |
| Round 3: `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |
| Round 3: `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files, no fixes |

Round 2's AC-1, AC-2 and scan runs came before the change of `IN_PROJECT` in `src/registry.ts`, and the run after it
covers the registry, help and structure tests again; `check.mjs` and Biome ran last, after this file.

Round 3's runs: the test of finding 5 ran first, then the fix, then the group tests (58 tests, the new one among
them), then the two tests of finding 2 and the other batches. AC-1, AC-2 and AC-5 ran after every change of the code,
of their test files and of the docs. The last change was a fix of the spaces in the seven new names of the spawn tests,
after which the spawn tests (the row above), `tsc` and AC-4 ran again. `check.mjs` and Biome on `adrian-rebuild` ran
last, after this file.

The one failure of the structure batch was T-28 (1)'s scan of refusal sites, which read the routes module's callback
parameter `refused(…)` as a call of the refusal constructor; the parameter is `refusal` now, and the registry tests
pass (55 / 55 with the routes tests).

## Fails before

The main session's runs after review round 2's fixes (Decision 10):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-208.gate` → exit 0, 3967 / 3967, tools
  840 / 840.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-208.fails` → exit 0. It ran the 22
  new and changed test files with the code of `HEAD` (`73101666`): 731 tests, 654 pass, 76 fail, 1 cancelled. The
  tool names every file as failing: the 21 of the run below and `test/cli/spawn.test.ts`.

The main session's runs after review round 1's fixes (Decision 9):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-208.gate` → exit 0, 3964 / 3964, tools
  840 / 840.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-208.fails` → exit 0. It ran the 21
  new and changed test files with the code of `HEAD` (`73101666`): 601 tests, 527 pass, 73 fail, 1 cancelled. The
  tool names every file as failing: the 18 of the run below, and `test/picture/activity.test.ts`,
  `test/project/git.test.ts` and `test/u11-live-activity.test.ts`.

The main session's runs (protocol step 4, D-146 (7)), after the fix of Decision 8:
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-208.gate` → exit 0, 3961 / 3961, tools
  840 / 840. Its first run, after the first `DONE`, exited 1 at 3959 / 3961, with the two tests of Decision 8.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-208.fails` → exit 0. It ran the 18
  new and changed test files with the code of `HEAD` (`73101666`): 577 tests, 506 pass, 70 fail, 1 cancelled. The tool
  names every file as failing:
  - `test/bin/limen-group-fixture.test.ts`, `test/cli/continue.test.ts`, `test/cli/group.test.ts`,
    `test/cli/migrate.test.ts`, `test/cli/old-names.test.ts`, `test/group-extensions.test.ts`;
  - `test/hook/communication.test.ts`, `test/hook/group-peer.test.ts`, `test/job/group-control.test.ts`,
    `test/job/group-packet.test.ts`, `test/project/modules.test.ts`, `test/project/project-wake.test.ts`;
  - `test/project/routes.test.ts`, `test/registry.test.ts`, `test/runtime/context-message.test.ts`,
    `test/runtime/roles.test.ts`, `test/runtime/wrapper.test.ts`, `test/s8-groups.test.ts`.
- `node --test adrian-rebuild/tools/test-context-size.mjs` → exit 0, 6 / 6, after Change 9. The tool does not cover
  tests of `adrian-rebuild/tools/`. The changed rows should fail at `HEAD`, whose templates hold `coordinator.md` and
  no `team.md` (guessed, not run). The first run of this test at the working tree, before Change 9, failed 3 / 6 (Open point 1).

Each run at `a47f5e61`'s code with this ticket's tests (the tests first, `src/` untouched), from the repository root:

- `node --test --test-name-pattern="team" test/project/routes.test.ts`: the file fails to load, `SyntaxError: The
  requested module '../../src/project/routes.ts' does not provide an export named 'ROUTE_KEYS'` (no team list reader).
- `node --test --test-name-pattern="team list|no team list" test/cli/group.test.ts`: 2 / 2 fail; both starts exit 2
  with `limen group start: missing --team` and `{"class":"usage","code":"BAD_ARGUMENT",…}`, where the first expects a
  run of the file's two teams and the second `ROUTE_MISSING` (exit 4).
- `node --test --test-name-pattern="REMOVED: group start with --team|D-046" test/cli/old-names.test.ts`: 1 / 3 fail;
  `group start … --team pi:p/m:high` exits 0 and starts a group (`class: 'ok'`), where `REMOVED` with `next`
  `limen group start spec/features/active/F001-demo` is expected.
- `node --test --test-name-pattern="T-18|ROLE_UNKNOWN" test/runtime/roles.test.ts`: 3 / 3 fail, `team is no job role;
  a job runs as worker, reviewer, judge, researcher, quality, coordinator or group-member`.
- `node --test --test-name-pattern="D-114|team" test/runtime/context-message.test.ts`: 3 / 3 fail with the same
  `ROLE_UNKNOWN`.
- `node --test --test-name-pattern="run file is a folder|old team record" test/cli/migrate.test.ts`: 2 / 2 fail; both
  runs of migrate exit 1 (`UNTYPED`, `EISDIR: illegal operation on a directory, read '…/.limen/groups/a-folder/run.json'`)
  with no group line, and the old record and run read as `coordinator` (`actual: [ 'coordinator', [ 'coordinator' ], 0,
  …`).
- `node --test --test-name-pattern="FIFO|older Limen wrote" test/project/project-wake.test.ts`: 2 / 2 fail; the header
  of a run whose file is a folder throws `Error: EISDIR: illegal operation on a directory, read`, and of a final job's
  older folder throws `NOT_MIGRATED` (`… holds job records of an older Limen …`).
- `node --test test/bin/limen-group-fixture.test.ts`: 3 / 3 fail; the commit's limits have the group module off and
  routes no team list (`{ group: false, teams: undefined, … }`), and the output prints `export PATH=…`,
  `export LIMEN_TEST_MODE=1`, `export LIMEN_HOME=…` and `pi --no-extensions …`, with no seat step and no start tool.

The outputs are kept in the session's scratchpad; the main session checks them again with `fails-before.mjs`.

Review round 1's fixes (Decision 9), each new or split test run with the code of `HEAD` (`73101666`, `git archive HEAD`
unpacked in the session's scratchpad, the working tree's changed test files copied over it, as `fails-before.mjs`
does), the tests written before the fixes of finding 3 and run at the working tree first; `<node>` stands for the path
of the Node that ran them:

- Finding 2: `node --test --test-name-pattern="run file that is a" test/project/project-wake.test.ts` at `HEAD` → exit
  1, 2 / 2 fail. The folder's test fails with `Error: EISDIR: illegal operation on a directory, read` at
  `readFileSync (node:fs)` in `readRunSync`. The FIFO's test fails by its bound after 30 064 ms: `actual: { failure:
  'spawnSync <node> ETIMEDOUT', status: null, headers: '' }`, where `{ failure: undefined, status: 0, headers:
  '[null,"Group 8b7c6d5e-… finished: its final result … holds 1 open divergence.\nRun limen group land 8b7c6d5e-… …"]\n' }`
  is expected. At the working tree, whose read already waited on no pipe (Change 6), both pass: the finding was the
  test's, not the code's.
- Finding 3, at the working tree before the fix (`src/project/git.ts` and `src/picture/activity.ts` as round 1 left
  them, which read `run.json` as `HEAD` does): `node --test --test-name-pattern="read with no wait"
  test/project/git.test.ts test/picture/activity.test.ts` → exit 1, 2 / 2 fail, each by its bound (30 065 ms and
  30 052 ms): `actual: { failure: 'spawnSync <node> ETIMEDOUT', status: null, page: '' }`, where `{ failure: undefined,
  status: 0, page: '{"jobs":["2026-12-11-f012-team-1-worker-1a2b3c4d"],"groups":[]}\n' }` is expected, and `actual: {
  failure: 'spawnSync <node> ETIMEDOUT', status: null, refusal: '' }`, where `{ failure: undefined, status: 0, refusal:
  '{"class":"refused","code":"GROUP_RECORD","message":"the run file of group 3f2a9c1e-… does not read: …/run.json:
  expected a regular file with one name, got \"another kind of file\""}\n' }` is expected. The same two at `HEAD`
  (`--test-name-pattern="read with no wait|nest as one tree"`, with `test/u11-live-activity.test.ts`) → exit 1, the
  two fail the same way (30 103 ms and 30 073 ms), and the tree test with its fixture under `.limen/` passes.
- No child process was left after a run that hit the bound (`pgrep`): `spawnSync` kills the child at the bound, and
  the signal ends its blocked `open`.

Review round 2's fixes (Decision 10), run at the working tree before the fix of `validateGroupStart`, the test written
first:

- Finding 5: `node --test --test-name-pattern="with no team list in the published routes file, starts the team left"
  test/cli/group.test.ts` → exit 1, 0 / 1. The rerun exits 4 with `ROUTE_MISSING`
  (`<copy>/.agents/limen/routes.json has no team list; every group start refuses until the owner sets the team list, …`),
  and the run keeps its `startFailure`. Actual `[ 4, 'ROUTE_MISSING', [ undefined, undefined, undefined ], { team:
  'team-2', message: 'the base moved', at: … } ]`, expected `[ 0, null, [ 'p', 'm-2', 'low' ], undefined ]`. After the
  fix it passes. At `HEAD` the start would refuse earlier: `group start` without `--team` exits 2 with `missing --team`
  (`BAD_ARGUMENT`), as the round-1 group tests showed. This was not run here; `fails-before.mjs` runs it.
- Finding 2's two tests cover code this ticket wrote and have no fix of their own. The wake test failed when
  `unlessRunUnread`'s list lacked `GROUP_UNREADABLE` (Proof). At `HEAD` the run's read is a plain `readFileSync`,
  which throws ENOTDIR as is, so both tests should fail there (guessed, not run). `fails-before.mjs` runs them.

## Deviations from the ticket

1. Decision 4's seat steps name their sections in `docs/seat/README.md#the-owner-channel` (install steps 1, 3 and 4),
   where the remote, root's owner entries and the owner channel's install are documented; `docs/setup.md` holds no
   section of them, only `#owner-files`, which links there, and the fixture names it beside step 3. The start tool's
   line names `docs/setup.md#start-a-coordinator-in-a-herdr-pane`.
2. The fixture's limits file also sets `maxJobs` 3: a start refuses `MAX_JOBS` when its teams' first jobs are more
   than `maxJobs` (A-014), and `limen init` proposes 1, so without it the fixture's three teams would not start.
3. The fixture no longer sets the test knob `LIMEN_HOME` for itself: its `limen init` registers the project in the
   account's registry, as every `limen init` does, which the seat sweep and the start queue read for the jobs of the
   coordinator that Decision 4 makes the lead. The test gives it test mode (`LIMEN_TEST_MODE=1`) and a `HOME` of its
   own, so no test writes the account's registry.
4. The goldens of the team's context message keep their file names, `test/runtime/context-message/group-team.md` and
   `group-team-continuation.md`; only their text changed (the marker `role="team"`, the heading `## Role: team
   (limen/templates/team.md)`), rewritten with `node --test test/rewrite-references.ts`. A rename would delete
   tracked files the ticket's `## Change` does not name (the index rule).
5. The run file's read gives a new code for a failure of the file system, `GROUP_UNREADABLE` (environment, exit 4),
   beside `GROUP_RECORD` for a file of another kind or size, as T-02 classes a permission or file-system failure; it is
   no refusal or usage code, so no registry entry declares it. `readRun` reads through `readRunSync`'s one guarded read
   (T-25 (1)).
6. `limen migrate`'s `groupLines` keeps its catch of a LimenError: every failure of the run file's read is one now, so
   a run file that does not read, whatever its reason, is named and the report goes on; an error that is no read's
   failure, a defect, still ends the command (T-01).
7. Beyond the readers Change 4 lists, the role follows in `src/job/spawning.ts` (the spawn group's role, the member
   slot check), `hook/group-peer.ts` (the hold of a team's run, R-207), `src/runtime/wrapper.ts` (the deadline steer's
   table, whose `coordinator` row was the team's) and `src/picture/activity.ts` (Decision 6). The texts that named a
   team's job "team coordinator" in `src/` say "team's own job" (`GROUP_WORKER_SPAWN`, `GROUP_NOT_ALLOWED`, the
   comments), and `SPAWN_LEAD_ROLE`'s text says "a group's team jobs come only from limen group start" (AC-6).
   `limen spawn team` outside a group is not refused by `SPAWN_LEAD_ROLE`: like `group-member` it gets `MODULE_OFF`, or
   `ROUTE_MISSING` naming that only a group starts a job of that role.
8. `src/project/leftovers.ts`'s list of unread role copies keeps `coordinator`, the file name a project's copy of the
   team's role had under R-040; its comment says so.
9. Docs beyond Change 7's three places, each made false by this ticket otherwise (D-121): `docs/setup.md` → Hooks (the
   marker of a team's message), and in `docs/groups.md` the wake of a run file that does not read and the proof setup
   of the fixture.
10. Tests beyond Change 8's list, each because its fixture or expectation used `--team` or the role `coordinator`:
    `test/plant.ts` (`writeRoutes` writes a team list, one team by default, and `publishTeams`), `test/s8-groups.test.ts`,
    `test/group-extensions.test.ts`, `test/cli/continue.test.ts`, `test/hook/group-peer.test.ts`,
    `test/job/group-control.test.ts`, `test/job/group-packet.test.ts`, `test/registry.test.ts` (the ratchet lists lose
    the two removed tests and `BAD_TEAM` and `NO_TEAM`) and `test/runtime/wrapper.test.ts` (the team's deadline steer).
    In `test/cli/old-names.test.ts` the two tests of a removed engine in `--team` went, since no command line names an
    engine now; the engines' wording stays checked against `removedEngine`.
11. Two more tests outside Change 8's list, which the main session's gate after `DONE` found still expecting the old
    role (Decision 8; gate exit 1, 3959 / 3961): their expectations changed, not the code.
    `test/hook/communication.test.ts` ("the coordinator's context message names an unknown role and an unknown field of
    the published routes file in a part of its own") expects the part `- scout: expected one of the roles coordinator,
    worker, reviewer, researcher, judge, quality or team, got {"model":"m"}`, since `team` is a key of the routes file
    now (`ROUTE_KEYS`); `test/project/modules.test.ts` ("every role of the role table that belongs to a module and that
    an engine runs has its template in templates/") expects the role `["team", "group"]` where it had
    `["coordinator", "group"]`.
12. Review round 1, finding 2 (Decision 9 (2)): the test of a run file that is a folder or a FIFO became two tests, so
    that each fails at `HEAD` for its own reason, the folder's by EISDIR and the FIFO's by its bound (T-29 (3)); with
    one test the folder's raw error at `HEAD` would have ended it before its FIFO half ran. The FIFO's runs its call in
    a process of its own, since a read that waits blocks its own process, where no time limit of the test could fire.
13. Review round 1, finding 3 (Decision 9 (3)): the registry's `IN_PROJECT`, the codes of `limenRoot`, now declares
    `GROUP_NOT_FOUND` and `GROUP_RECORD`, the typed errors of the run's read that `limenRoot` now gives, so each entry
    that names `limenRoot`'s codes declares them (T-28 (1)); `GROUP_UNREADABLE` is no refusal or usage code (Deviation
    5). `test/u11-live-activity.test.ts`, outside the decision's list, moved its tree test's jobs and group run under
    `.limen/`, as the page now finds the run from the project root above `.limen/jobs`.
14. Review round 1, finding 1 (Decision 9 (1)): beside the parameter, the comment of `removedEngine`
    (`src/old-names.ts`), which said a spawn gets its line, now names the reader of a recorded engine, so it stays true
    (T-30).
15. Review round 2, finding 1 (Decision 10 (1)): beyond `group start --team`, the list of removed names whose `next` is
    a command now also names seven names that the sentence lacked at `HEAD` already: `keeper`, the role `keeper`,
    `board --write`, `group publish`, `spawn --role`, `spawn --review` and `ticket new --lane`. With only `group
    start --team` added, "every other removed name has `null`" would stay false for them, which the decision's reason
    (D-121) and Change 7 ("the old names' list of `docs/commands.md`", each sentence true) do not allow. The sentence
    is in Change 7's place; each `next` is the one `test/cli/old-names.test.ts` `NEXTS` checks.
16. Review round 2, finding 6 (Decision 10 (5)): beyond the test names and comments, the identifiers of
    `test/cli/spawn.test.ts` that named the team's job with the word went too (T-18: "code identifiers included").
    `TEAM_COORDINATOR` is `TEAM_RUN_JOB`, since `TEAM_JOB` already names another job of the file. `teamRun`'s member
    `"coordinator"` is `"team"`, and its local `coordinator` is `teamJob`. The comment above the test of a team's
    worker route said the route was "the route its --team gave". It now says the route is "the route its run recorded
    at the group's start", since `--team` went (T-30). The fixtures' data stay: the run's member role `coordinator`,
    which its comment explains, and the role `coordinator` of the records that `BRANCH_MISSING` and `teamReview`
    write, which the tests do not read.
17. Review round 2, finding 5 (Decision 10 (4)): the docs say that only a start that would record a new run reads the
    team list and refuses `ROUTE_MISSING` without it, and that the same start run again on the open run takes the teams
    and their routes from the run (D-121). They are `docs/groups.md` → Start (the `team` bullet and the paragraph on
    `GROUP_PARTIAL_START`), `docs/setup.md` → Routes file (the `team` bullet) and `docs/commands.md` → Team groups.
    `ROUTE_MISSING`'s own line, "every group start refuses until the owner sets the team list", stays as it is. A
    role's line says "every worker start refuses" too, though a continuation runs on its recorded route.
18. Review round 2, finding 5: a rerun still checks `--rounds`, `--workers` and `--timeout`, as it did before this
    round (`groupSettings` runs before the check for an open run), though its run keeps its own. So a rerun with a
    malformed flag is still a usage error. Only the team list moved behind that check.

## Unmeasured

- A real Pi run of the fixture's group: seat step 8.1 (T-28 (5)), out of scope; `unmeasured`, no M-NN of `plan.md` →
  `## Measurement` covers groups, and the group module is off on the seat (G1.10).

## Open points

1. The gate's tools test `adrian-rebuild/tools/test-context-size.mjs` fails 3 / 6 at this change (run above): its `ROWS`
   expect the row `group team (\`coordinator.md\`)` last, while `role-context.mjs` now lists `templates/team.md` as the
   job role `team`, between `reviewer` and `worker` (`actual: [ 'coordinator (owner-facing)', 'judge', 'quality',
   'researcher', 'reviewer', 'team', 'worker' ]`). The tool is a reserved path that `## Change` does not name, so I left
   it. The fix is the main session's: the rows of `HEAD` get `["team", "group-team.md"]` in the job roles' order, and
   the a0.3.0 test keeps its own rows with `group team (\`coordinator.md\`)`, which `GROUP_ROLES` still names for an
   older ref (`role-context.mjs` line 25, `context-size.mjs` line 106). Resolved: the main session made that fix
   (Change 9, Decision 7); the test passes 6 / 6.
2. `templates/modules/group/manual.md`, the coordinator's group module text, still shows `--team
   ENGINE:PROVIDER/MODEL:THINKING` and says a continuation needs route choices; it is R-077's text (Out of scope, R-206's
   open point). A coordinator that follows it gets `REMOVED` with the same start without `--team` in `next`. Review
   round 2, finding 3, kept it for R-077 (`review.md` → Round 2).
3. `templates/team.md` still opens `# Group team`, R-077's words (Decision 2).
4. `docs/jobs.md` line 162 and `docs/commands.md` line 180 still say a "team coordinator" spawn or a "group worker's";
   they are outside Change 7's places and stay true of the behaviour, so I left them. Resolved in review round 1's
   fixes (Decision 9 (4)): both say "team job". The names of seven tests and three comments of `test/cli/spawn.test.ts`
   still call the team's job "a team coordinator" (lines 133, 691, 704, 740, 744, 784, 798, 2233, 2244, 2258); they are
   outside finding 4's two sentences, and T-29 (6) renames a test in the ticket that rewrites its module. Resolved in
   review round 2's fixes (Decision 10 (5), Deviation 16).
5. The fixture's seat steps assume a GitHub repository the owner makes and pushes to by hand and the owner channel's
   account; whether the fixture is used at all is gate 5.8's, with seat step 8.1 (Decision 4).
6. `docs/groups.md` → Start, a sentence this ticket did not touch and that `HEAD` holds as it is: "Repeating `group
   start` returns the feature's group ID and launches nothing until that group is closed or stopped". The paragraph on
   `GROUP_PARTIAL_START` says the same command, run again, starts the teams with no job yet. So the first sentence is
   true only of a run whose teams all started. I left it, since it is outside this round's findings and outside the
   ticket's delta. Resolved by the main session after review round 3: the sentence names that exception (`review.md` →
   Round 3).
7. Review round 3, finding 2 (T-18): `test/job/finalize.test.ts` lines 315 and 340 (a test name and its comment) and
   `test/u11-live-activity.test.ts` line 132 (a comment) still call a team's job "a team's coordinator". The rounds of
   fixes are spent, so this note goes here (D-092); the ticket that next changes either file renames them.
8. Review round 3, findings 3 and 4: the `GROUP_UNREADABLE` wake test asserts the header's `gone` and its reason, not
   the hook's log line, which the hook's own test of a gone project wake covers (`test/hook/wake.test.ts:1228`); and the rerun test fails at `HEAD` on the removed `--team`
   form, so only the run at the working tree before Decision 10 (4) (Proof, `ROUTE_MISSING`) shows its own mechanism
   failing.
