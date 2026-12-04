<!-- PL: Wynik R-152 (noc 3–4.12, drugi przebieg, przy `26269d9`). Trasy ról pochodzą z pliku właściciela
`.agents/limen/routes.json` opublikowanej kopii (nowy moduł `src/project/routes.ts`); spawn, review, keeper i joby
GitHub biorą trasę i limit czasu swojej roli, continue i wznowienie trasę rodzica, a joby grup trasę zespołu. Flagi trasy
i `--timeout` odmawiają liniami `OLD_FLAGS`, `LIMEN_WORKER_MODEL` jest nazwą usuniętą, rekord zapisuje faktyczną trasę
z limitem czasu, narzędzie startu koordynatora czyta trasę z kopii. Runda poprawek 1 (F1, Decyzja 9): plik tras,
którego nie da się odczytać, odmawia komunikatem z plikiem i przyczyną, bez roli i pola, jak plik limitów. Stan:
zamknięty; bramka 2696/2696, `fails-before` w dwóch wywołaniach (Decyzja 8), recenzja PASS w dwóch rundach. -->

# R-152 outcome: routes per role come from `routes.json`; route flags are refused; the coordinator's route comes from the file

## What was done

1. The routes file (Change 1): `src/project/routes.ts` (new, a basename no other file has) reads
   `.agents/limen/routes.json` of the published copy (`routesFile` → `promptRoot`) through the boundary module, at each
   start. Keys: `coordinator`, `worker`, `reviewer`, `keeper`, `researcher`, `judge`, `quality` (`ROUTE_ROLES`);
   fields `provider`, `model`, `thinking` (one word each) and, for every job role, `timeout` (the `--timeout` form).
   - `jobRoute(root, role)` returns `{provider, model, thinking, timeout}` (ms) or throws `ROUTE_MISSING`
     (environment, exit 4, `next` null): no file, a text that is no JSON object, no entry of the role, an entry that is
     no object, or a missing or invalid field. The message names the copy's file, the role or `role.field`, and "every
     <role> start refuses until the owner sets <role's fields | role.field> in that file through the owner channel's
     land-owner". A file that exists but cannot be read (any read failure but ENOENT and ENOTDIR, such as EISDIR for a
     folder at its path) refuses with "<file> cannot be read: <reason>; the owner changes it through the owner channel's
     land-owner", naming no role and no field, as `src/project/limits.ts` words its own unreadable file (`readRoutes`;
     round 1, F1). A role without a key (`coordinator` of a group, `group-member`) refuses with a line saying only a
     group starts it.
   - `coordinatorRoute(root)` reads the `coordinator` entry the same way with the code `COORDINATOR_ROUTE`, an
     unreadable file with the same message.
   - `ignoredRoutes(root)` lists each unknown key and each unknown field of a known role as a `BadData`; the coordinator's
     context message names them in a part `## Ignored routes (.agents/limen/routes.json)` (one intro line, one line per
     entry, no text when there is none), beside R-062's ignored limits part (`src/runtime/context-message.ts`). An
     unreadable file refuses there with `ROUTE_MISSING` and the same message as `jobRoute`'s, not as the worker's.
   - `missingRouteLines` builds `limen migrate`'s report lines (Change 8).
2. Spawn, review, keeper and the GitHub jobs (Change 2), `src/job/spawning.ts`: `SpawnRequest` has no route fields.
   Validate resolves the route after the module check and the role's preamble (`spawnRoute`): a group's job takes its
   team's recorded route (from `--team`), every other job its role's entry and time limit. `preflightEngine`, the
   context message's audience, the record and the transport (`LIMEN_PROVIDER`, `LIMEN_MODEL`, `LIMEN_THINKING`,
   `LIMEN_TIMEOUT_MS`) take that route. `keeper` lost its 20-minute default; `github review` runs on the reviewer's
   route, `github work` on the worker's (`src/commands/github.ts`, `src/integrations/github-claims.ts`).
3. Removed flags (Change 2, 3): `--engine`, `--provider`, `--model`, `--thinking` and `--timeout` left the registry entries
   of `spawn`, `continue` and `keeper`, the four route flags those of `github review` and `github work`
   (`src/registry.ts`, `{ removed: … }` parts). `src/old-names.ts` has one `OLD_FLAGS` entry per command and flag (23),
   line: `limen <command> <flag> was removed with routes from the owner's routes file (R-152); a job takes its role's
   provider, model, reasoning level and time limit from .agents/limen/routes.json of the published copy, a continuation
   its parent's and a group's job its team's; Pi is the only engine, and the owner changes the file through the owner
   channel's land-owner`, exit 2, `REMOVED`, `next` null (D-046 (1): no fixed command replaces the call).
4. `continue` and the quota resume (Change 3), `src/job/continuation.ts`, `src/runtime/resuming.ts`: `ContinueRequest`
   has no route fields; `continuationRoute` takes the parent's recorded provider, model, thinking and timeout. A record
   with any of provider/model/thinking null or empty takes all three from the role's entry of the file; a record with
   no timeout takes the file's timeout; a group member's takes its team's route and its deadline. `defaultModel()`, the
   `openai-codex/…` fallback, `resolveSpawnEngine` in continue and `ENGINE_MISMATCH` are gone (`src/runtime/engine.ts`).
   The resume's request names no route (`resumeRequest`).
5. `LIMEN_WORKER_MODEL` (Change 3), `src/config.ts`: now `removed`, replacement `the job role's route in
   .agents/limen/routes.json`; it no longer crosses into a job. It was the last `exception`, so the kind went with it
   (Deviation 4); `ignoredSettings` returns the ignored list and `limen status` (`src/project/summary.ts`) names the
   variable as no longer read.
6. The record (Change 4), `src/job/record.ts`, `src/job/creation.ts`: `route.timeout` (ms or null), written at every
   start with the effective value (a group job's: what its deadline leaves); absent in an older record it stays absent
   and reads as null (as `cpuPeakPercent`), `RECORD_VERSION` stays 1.
7. The coordinator's start tool (Change 5), `seat/coordinator.ts`: reads `coordinatorRoute(root)` from the copy after the
   copy and engine checks; a refusal is `COORDINATOR_ROUTE` (exit 4) naming the copy's file and the field, `next`: "the
   owner sets the coordinator entry of <file> through the owner channel's land-owner, then run <start>". `readRoute`,
   the `routeFile` input and `COORDINATOR_ROUTE_FILE` of `seat/units.ts` are gone; `CoordinatorRoute` became `RoleRoute`
   of `src/project/routes.ts` (`src/runtime/coordinator-session.ts`).
8. Texts (Change 7): the claim prompt names no route flag and no "standing model policy" of the board
   (`src/integrations/github-claims.ts`); `templates/manual.md` lost Policy precedence, Routes, the A-030 sentence of the
   Default loop and of Recovery, and the route flags of its examples and of the Spec keeper; the GitHub and research
   module manuals lost their `<board …>` flags; the reference `test/runtime/context-message/owner-facing-coordinator.md`
   was rewritten by `node --test test/rewrite-references.ts`. The group packet names the team's route and no flag
   (`src/job/group-packet.ts`). Land's keeper fix line (`src/spec/ticket-check.ts`) and the `BRIDGE_MISSING` message
   (`src/runtime/engine.ts`) no longer name removed flags.
9. Docs: a `Routes file` section in `docs/setup.md` (with the Models section, the coordinator start's step 6 and the
   worker example), `docs/commands.md` (generated sections, a `Routes` paragraph, the status line), `docs/jobs.md`
   (examples, limits table, resume, environment, migrate report), `docs/groups.md`, `docs/seat/README.md`,
   `docs/seat/agent-setup.md`, `README.md`.
10. `limen migrate` (Change 8), `src/project/owner-drift.ts`: one `routes:` line when the copy (or HEAD) has no routes file
    or it is no JSON object, else one per missing or invalid `coordinator`, `worker` or `reviewer` entry; nothing written.
11. Tests (Change 9): `test/project/routes.test.ts` (new); new tests in `test/cli/spawn.test.ts`,
    `test/cli/continue.test.ts`, `test/runtime/resuming.test.ts`, `test/cli/sweep.test.ts`, `test/seat/coordinator.test.ts`,
    `test/cli/migrate.test.ts`, `test/cli/keeper.test.ts`, `test/cli/github.test.ts`, `test/cli/group.test.ts`,
    `test/hook/communication.test.ts`, `test/config.test.ts`, `test/cli/status.test.ts`. The plant's first commit holds a
    routes file (`writeRoutes`, every role `p`/`m`/`high`, timeouts 90m and the keeper's 20m, the old defaults);
    `routed()` is gone and `spawnJob` passes no route flag; 34 test files follow.

No `git rm` or `git mv` was used; the index is untouched. New untracked files: `src/project/routes.ts`,
`test/project/routes.test.ts`, this file.

## Proof

The implementer's runs after the change (D-161 (a): scope tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test test/project/routes.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts
  test/runtime/resuming.test.ts` → exit 0, 119 tests, 119 pass.
- AC-2: `node --test test/seat/coordinator.test.ts test/cli/keeper.test.ts test/cli/github.test.ts test/config.test.ts
  test/cli/status.test.ts test/templates.test.ts` → exit 1, 206 tests, 181 pass, 25 fail. All 25 are `github poll`
  tests of `test/cli/github.test.ts` (and one `github work` test whose setup polls first): the poll exits 4,
  "GITHUB_CONFIG: unsafe owner or permissions on /tmp", since this run used the shell's `TMPDIR`, `/tmp` (mode 1777),
  which the poller refuses as the gate's own `gate-env.mjs` says. The poll stops at its state check, before any claim
  or job, so no route code runs. Not run again (Open point 4); every other test of the six files passes.
- `node --test test/s1-spawn.test.ts test/s2-herdr.test.ts test/s3-finish-wake.test.ts test/s4-steering.test.ts
  test/s6-keeper.test.ts test/s8-groups.test.ts test/group-extensions.test.ts` → exit 0, 61 tests, 61 pass.
- `node --test test/runtime/wrapper.test.ts test/cli/abandon.test.ts test/cli/migrate.test.ts test/cli/sweep.test.ts
  test/operation.test.ts test/job/spawning.test.ts test/integrations/github-claims.test.ts test/cli/group.test.ts` →
  exit 0, 226 tests, 226 pass.
- `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/cli/stop.test.ts test/cli/show.test.ts
  test/cli/stats.test.ts test/cli/ticket.test.ts test/cli/picture.test.ts test/cli/replay.test.ts test/cli/init.test.ts
  test/cli/workspace.test.ts test/cli/handoff-show.test.ts test/cli/old-hosted.test.ts test/plant.test.ts` → exit 0,
  173 tests, 173 pass.
- `node --test 'test/job/*.test.ts' test/runtime/engine.test.ts test/runtime/roles.test.ts test/runtime/launcher.test.ts
  test/runtime/pruning.test.ts test/runtime/job-setup.test.ts test/runtime/reap.test.ts test/runtime/retiring.test.ts
  test/runtime/start-queue.test.ts 'test/u*.test.ts' 'test/picture/*.test.ts' test/project/owner-files.test.ts
  test/project/limits.test.ts test/boundary.test.ts` → exit 0, 341 tests, 341 pass.
- `node --test 'test/hook/*.test.ts' 'test/seat/*.test.ts' 'test/integrations/*.test.ts'` → exit 1, 621 tests, 620
  pass, 1 fail: `test/integrations/github-doctor.test.ts`, "the private poller state line passes a root of the state at
  0710 or 0700 and asks to repair one at 0750", whose fixture lies under `/tmp` (as R-142's Open point 3); not run again.
  `test/s10-doorbell.test.ts` fails the same way at its first `github poll` (exit 4).
- On the finished tree: `node --test test/project/routes.test.ts test/cli/spawn.test.ts test/cli/continue.test.ts
  test/runtime/resuming.test.ts test/s1-spawn.test.ts test/cli/land-refusals.test.ts test/config.test.ts
  test/structure.test.ts test/references.test.ts` → exit 0, 273 tests, 273 pass; `node --test test/help.test.ts
  test/registry.test.ts test/parser.test.ts test/cli/old-names.test.ts test/templates.test.ts
  test/runtime/context-message.test.ts test/hook/communication.test.ts test/cli/migrate.test.ts test/cli/sweep.test.ts
  test/cli/keeper.test.ts test/cli/group.test.ts` → exit 0, 384 tests, 384 pass.
- `npx tsc --noEmit` → exit 0, no output.
- AC-5: `npx biome check --error-on-warnings .` → exit 0, "Checked 399 files". `node adrian-rebuild/tools/check.mjs` →
  exit 0, "0 errors".
- AC-6: `git grep -n -e 'gpt-6-astra' -e 'coordinator-route.json' -e '<board ' -- src seat templates` → no output
  (exit 1).
- AC-4, the main session's run: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-152.gate` →
  exit 0, 2694 tests, 2694 pass (582.7 s); the 25 `github poll` tests, `test/s10-doorbell.test.ts` and the
  `github-doctor` test of Open point 4 pass there, under the gate's private `TMPDIR`.
- AC-3: the main session's runs, under `## Fails before`.
- AC-7 (judgment):
  - Every job start passes `startSpawn`/`checkedSpawn` (spawn, review, keeper, GitHub jobs, group start) or
    `startContinue`/`checkContinue` (continue, the round driver, the quota resume); their requests have no route field,
    and their validate takes the route from `jobRoute` (the copy's file), `teamRoute` (the group's run) or the parent's
    record. The coordinator's start takes it from `coordinatorRoute` alone.
  - No flag gives a route (the registry entries hold them as removed parts) and no environment variable does
    (`LIMEN_WORKER_MODEL` is removed, `LIMEN_TIMEOUT_MS` is transport the spawner sets, and a spawner's own value is
    dropped from the job, the existing test "a spawn from an environment that holds LIMEN_TIMEOUT_MS=1000 …").
  - A missing role or field refuses naming the file, the role and the field (`test/project/routes.test.ts`).
- Round 1 fixes (F1, `ticket.md` → Decision 9), the implementer's runs (D-161 (a)): `node --test
  test/project/routes.test.ts test/runtime/context-message.test.ts test/seat/coordinator.test.ts` → exit 0, 109 tests,
  109 pass (`test/project/routes.test.ts` alone: 15 tests, 15 pass, among them the two new tests "ROUTE_MISSING: a
  routes file that cannot be read …" and "COORDINATOR_ROUTE: a routes file that cannot be read …"); `node --test
  test/structure.test.ts test/references.test.ts` → exit 0, 87 tests, 87 pass; `npx tsc --noEmit` → exit 0, no output;
  `npx biome check --error-on-warnings .` → exit 0, "Checked 399 files"; `node adrian-rebuild/tools/check.mjs` → exit
  0, "0 errors". The main session's runs after them: `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-152.gate` → exit 0, 2696 tests, 2696 pass (575.0 s); the second call of Decision 8
  again (`… --out node_modules/.rebuild-review/R-152.fails-2` with the 29 files, `test/plant.ts` and the reference),
  since the round changed `test/project/routes.test.ts` → exit 0, 762 tests, 481 pass, 281 fail (197.4 s); the first
  call's inputs (`test/s8-groups.test.ts`, `test/plant.ts`) did not change in the round, so it was not run again.

## Fails before

AC-3, the main session's runs at `26269d9`, in two calls by `ticket.md` → Decision 8 (one call over all 30 changed
test files ended its test run at 599.2 s, 768 tests, 282 failing, and was killed at the 600 s command limit before its
verdict):

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-152.fails-1 test/s8-groups.test.ts
  test/plant.ts` → exit 0: 7 tests, 3 pass, 2 fail, 2 cancelled (501.8 s); "a member's finish completes while another
  process holds the cabinet …" times out at 180 s, "each recipient reads a finding once …" and "close refuses a member
  with uncommitted work …" fail on `3 !== 0`.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-152.fails-2` with the other 29
  changed test files, `test/plant.ts` and `test/runtime/context-message/owner-facing-coordinator.md` → exit 0: 762
  tests, 481 pass, 281 fail (195.4 s); among them `test/project/routes.test.ts` (no `src/project/routes.ts`) and the
  start tool's tests of `test/seat/coordinator.test.ts` (in the test at `:845`, `readRoute` at
  `seat/coordinator.ts:314` throws `ERR_INVALID_ARG_TYPE`; "outside a Herdr pane no tab is renamed" fails on
  `5 !== 0`).

The implementer's own runs, with the new and changed tests and `test/plant.ts` in place and nothing under `src/` or
`seat/` changed yet:

- `node --test test/project/routes.test.ts` → exit 1, 1 test, 1 fail: `ERR_MODULE_NOT_FOUND`,
  `url: 'file:///…/src/project/routes.ts'`.
- `node --test --test-name-pattern='routes file|REMOVED: spawn --model|ROUTE_MISSING|recorded route|LIMEN_WORKER_MODEL
  is set|names no route|team.s recorded route' test/cli/spawn.test.ts test/cli/continue.test.ts
  test/runtime/resuming.test.ts test/cli/sweep.test.ts test/cli/migrate.test.ts` → exit 1, 12 tests, 0 pass, 12 fail:
  - the spawn, continue, keeper and sweep tests that start a job: `Error: spawn failed (2): limen spawn: missing
    --engine, --provider, --model, --thinking` (`BAD_ARGUMENT`), since the changed `spawnJob` passes no route flag;
  - "REMOVED: spawn --model and spawn --timeout …": actual `BAD_ARGUMENT` with `limen spawn: missing --engine,
    --provider, --thinking`, against `REMOVED` and the line that names the routes file;
  - "ROUTE_MISSING: a spawn whose published copy holds no routes file …": exit 2 `BAD_ARGUMENT` against exit 4;
  - the two `limen migrate` report tests: no `routes:` line;
  - the resume's request test: the request held `engine`, `provider`, `model` and `thinking`.
- `node --test --test-name-pattern='COORDINATOR_ROUTE|checkout.s routes file' test/seat/coordinator.test.ts` → exit 1,
  3 tests, 3 fail: `internal error: TypeError [ERR_INVALID_ARG_TYPE]: The "paths[0]" argument must be of type string.
  Received undefined … at readRoute (seat/coordinator.ts:314:18)`: the tool still read root's seat file.

Round 1 fixes (F1, `ticket.md` → Decision 9): the implementer's run with the two new tests of
`test/project/routes.test.ts` in place and `src/project/routes.ts` as round 1 left it (at `HEAD` the module does not
exist, so the whole file fails there with `ERR_MODULE_NOT_FOUND`, as above):

- `node --test test/project/routes.test.ts` → exit 1, 15 tests, 13 pass, 2 fail:
  - "ROUTE_MISSING: a routes file that cannot be read, a folder at its path, refuses a job's route and the
    coordinator's context message alike, naming the file and the reason and no role": actual `jobRoute(root,
    "worker")` and `ignoredRoutes(root)` messages `<copy>/.agents/limen/routes.json cannot be read: EISDIR: illegal
    operation on a directory, read; every worker start refuses until the owner sets worker's provider, model, thinking
    and timeout in that file through the owner channel's land-owner` (`jobRoute(root, "reviewer")` the same with
    `reviewer`), against `…, read; the owner changes it through the owner channel's land-owner`;
  - "COORDINATOR_ROUTE: a routes file that cannot be read, a folder at its path, refuses the coordinator's route naming
    the file and the reason and no role": actual `…, read; every coordinator start refuses until the owner sets
    coordinator's provider, model and thinking in that file through the owner channel's land-owner`, against `…, read;
    the owner changes it through the owner channel's land-owner`.

## Deviations from the ticket

1. Groups (Change 6 keeps `GROUP_ROUTE` unchanged). A team coordinator launches its workers with `limen spawn` and a team
   continues them with `limen continue`; with the route flags refused on both (Changes 2 and 3, Decision 4), no caller
   can give the team's route any more, so a group's job takes its team's recorded route from the run (set by `--team`
   at group start, Decision 3), and a member's continuation its parent's record, else its team's route. `GROUP_ROUTE`
   checked only that the flags named the team's route; with no flag it has no input, so it is gone from spawn and
   continue, from the registry's `refuses` and from `WITHOUT_CODE_TEST`. `GROUP_LAUNCH_FLAGS` no longer names
   `--timeout`. The packet says "Launch each worker with limen spawn; it runs on your team's route, <route>."
   `--team` and `GROUP_NO_ROUTE` are unchanged. Test: "a team coordinator's worker spawn runs on its team's recorded
   route, not the worker's route of the routes file".
2. Change 3's "a field the parent's record holds as null … takes the role's entry": provider, model and reasoning level
   go together, all from the record or, when one is null or empty, all from the file, so a recorded provider never runs
   with the file's model (a record of `openai-codex/…` with no provider would otherwise run on `pi-claude`); the time
   limit comes from the record or the file on its own.
3. `ENGINE_MISMATCH` is gone with `continue --engine`; `BAD_DURATION` and `BAD_ENGINE` leave spawn's and continue's
   `refuses` (group start keeps both). `BAD_ENGINE`'s message is now "the engine of --team must be pi", and its `CODE:`
   test moved from `test/cli/github.test.ts` to `test/cli/group.test.ts`; the GitHub test in its place is
   "ROUTE_MISSING: github work with no worker entry …". `OLD_ENGINES` say "Pi is the only engine" instead of "use
   --engine pi", a flag that no longer exists; the removed-engine tests of `test/cli/old-names.test.ts` run through
   `group start --team <engine>:p/m:high`, which renames one entry of `WITHOUT_SNAPSHOT` in `test/registry.test.ts`.
   The parser test "BAD_ARGUMENT: a spawn without --model and --thinking …" is gone with spawn's required flags, and its
   `WITHOUT_SNAPSHOT` entry with it.
4. `src/config.ts`: with `LIMEN_WORKER_MODEL` removed no name of kind `exception` was left, so the kind, `exception()`,
   `ExceptionName` and the crossing rule went, and `ignoredSettings` returns the ignored list alone; `limen status`
   prints no "read until a ticket replaces them" section any more. `test/config.test.ts` follows.
5. A routes file that exists but cannot be read refuses with `ROUTE_MISSING` (the coordinator's start tool with
   `COORDINATOR_ROUTE`), not with a code of its own as `LIMITS_UNREADABLE`; Change 1 names only `ROUTE_MISSING`. Its
   message is worded as the limits file's, "<file> cannot be read: <reason>; the owner changes it through the owner
   channel's land-owner", with no role and no field, and `jobRoute`, `coordinatorRoute` and `ignoredRoutes` give it
   alike (round 1, F1, `ticket.md` → Decision 9; before the round it named the starting role's fields, and
   `ignoredRoutes` the worker's).
6. Spawn's validate checks the role's preamble (`resolvePreamble`) before it reads the route, and `preflightEngine`
   after the module check, since the route depends on the role: a removed or unknown role still refuses with its own
   line, and a module role with its module off with `MODULE_OFF`, before `ROUTE_MISSING`.
7. Templates beyond the passages marked for R-062: AC-6 also needed the `<board …>` flags of the Spec keeper section
   (marked R-066) and of the research module manual (marked R-078) to go; the research manual's sentence on choosing the
   models of the two opinions went with them, as the coordinator no longer chooses a model.
8. The coordinator's start tool test "a route file that another account can write" is gone with the seat file; a new
   test shows the copy's route wins over the checkout's.

## Open points

1. `templates/coordinator.md` and `templates/group-member.md` still say a team launches workers "with `limen spawn` and
   its/your route", and `templates/modules/quality/manual.md` "using the board's quality choice"; they read as a route
   to pass, which spawn now refuses. Left for R-077 (groups) and the quality module's ticket, to keep T-09 sentences out
   of this ticket; the main session put them, with review round 1's note 4 on the research manual's two opinions, in
   `plan.md` → `## Tickets` → "Notes of R-152" for R-077, R-078 and R-079 (D-092).
2. `adrian-rebuild/tools/seat-check.mjs` still checks root's `/etc/limen/coordinator-route.json` in block `engine` (out
   of scope, a `Tools:` change after this ticket).
3. `## Deployment` 6.0/6.1 (each project's `routes.json` published before a0.6.0, the seat file removed after): written
   by the main session in this ticket's commit.
4. 25 `github poll` tests, `test/s10-doorbell.test.ts` and one `github-doctor` test fail in this sandbox only because
   `TMPDIR` is `/tmp`; the gate's private `TMPDIR` runs them, and they pass in the main session's gates (2694/2694,
   then 2696/2696). Not run again here (D-029).
5. The wrapper keeps its 90-minute fallback for a job started with no `LIMEN_TIMEOUT_MS`; every spawn and continue now
   passes one (a group's deadline included), so no start reaches it.
6. `limen show` and `limen stats` do not display `route.timeout`.
7. The start tool's `next` for `COORDINATOR_ROUTE` (`seat/coordinator.ts`) still says "the owner sets the coordinator
   entry of <file> through the owner channel's land-owner, then run <start>" when the file cannot be read; the message
   now names no role (F1), and the step stays right, since a readable file with that entry ends the refusal. Left as
   it is: F1 names the message, not the start tool's `next`.

## Unmeasured

- The coordinator's context message is smaller by the removed manual sections: `unmeasured` here beyond the T-09 budget
  test, M-01 (fixed context per role) and M-13.
- The seat's start of each coordinator from its copy's routes file, and a spawn there, are deployment checks
  (`## Deployment` 6.x), not measured here.
