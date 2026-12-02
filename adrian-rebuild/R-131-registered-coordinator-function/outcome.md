<!-- PL: Wynik R-131 (2.12, przy `b393e36`, zamknięty): jedna funkcja `registeredCoordinator` w module
rejestracji (żywa rejestracja, proces poza scope'em joba, potomek PID z rejestracji przez wspólny z `leadSession` spacer
przodków w `src/platform/ancestry.ts`) zastępuje `LIMEN_COORDINATOR`, `HERDR_ENV` i panel z `binding.json` w `github
connect`, `resolve`, `review`, `work` i w linii zlecającego; dzwonek pyta panel z rejestracji, doktor i poller porównują
z nią, `binding.json` nie trzyma panelu. `LIMEN_COORDINATOR` ma rodzaj `removed`, hook dopisuje ID sesji do
rejestracji pod jej blokadą, a zapis odmów odmawia linku. Po rundzie 1 recenzji (Decyzja 7): jedno sprawdzenie scope'u
joba (`ownJobScope`) dla funkcji i `SWEEP_IN_JOB`, linia zlecającego liczona w validate spawnu i continue, test starego
wiązania rozdzielony na dwa, ID sesji sprawdzane przed blokadą; każda poprawka z testem, który padał przed nią. Testy
zakresu zielone w środowisku bramki, `tsc`, Biome i `check.mjs` z kodem 0; bramka sesji głównej 2200/2200 i
`fails-before.mjs` z kodem 0; runda 2 recenzji PASS z czterema uwagami (do R-132 i R-082). -->

# R-131 outcome

## Done

1. The function (Change 1, Decision 3). `registeredCoordinator(root)` in `src/runtime/coordinator-registration.ts`, beside
   `liveRegistration`, gives the live registration or the refusal `NOT_COORDINATOR` (class `refused`, exit code 1, `next`
   null) whose message names which condition failed, in this order:
   - no live registration: "the project <root> has no live registered coordinator, whose session alone may run this;
     start one with node /opt/limen/seat/coordinator.ts start <root>" (the Risk's "the refusal names the tool");
   - a job's scope: `ownJobScope()` (`src/runtime/launcher.ts`, beside `jobOfScope`, since round 1's F1 the one owner
     of the check, which `limen seat sweep`'s `SWEEP_IN_JOB` calls too) finds a part of the caller's cgroup that
     `jobOfScope` reads as a job's scope; the message names that scope. It comes before the ancestry, since a job
     descends from the coordinator while its spawn runs;
   - the ancestry: the caller is the registered pid or descends from it, by `ancestorPids()`, the bounded walk (32 links
     from the parent, never pid 1) that `leadSession` now uses too (`src/platform/ancestry.ts`, new; `leadSession`
     keeps its behaviour, the walk only moved). The message names the registered pid.
   No environment variable is read. A damaged registration throws `liveRegistration`'s `BAD_DATA`.
2. Consumers (Change 2, Decision 1).
   - `github connect`, `github resolve`, `github review` and `github work` ask the function (`asCoordinator` in
     `src/integrations/github-claims.ts`); `insideCoordinator` and the `HERDR_ENV`/`LIMEN_COORDINATOR`/`HERDR_PANE_ID`
     test of `connectDoorbell` are gone. `GITHUB_NOT_COORDINATOR` is gone with them; `NOT_COORDINATOR` replaces it.
   - `ensureGithubCoordinator` became `doorbellCoordinator`: the binding and origin check as before, then the live
     registration and its `pane`; none, or one without a pane, refuses with the new `GITHUB_NO_COORDINATOR` (exit 1),
     naming the start tool. Herdr's `agent get` and `liveCoordinator`/`HerdrAgentRow` (`github-review.ts`) are gone.
     `github ensure` prints `live coordinator pid <pid> in Herdr <pane> for <repo>`.
   - `github deliver` prompts the pane the registration names (`promptCoordinator(root, pane, …)`), never one stored in
     the binding.
   - The doctor's line `live registered Herdr agent` became `live registered coordinator in a Herdr pane`
     (`checkRegisteredCoordinator`, exported for its test); a damaged registration is a repair line with its message.
     The binding line no longer asks for a pane.
   - The poller (`takeAnswer`) takes a no-job answer only when the answer's `coordinator`, now `{pid, startedAt}` written
     by `github resolve`, equals the project's live registration; an older answer naming a pane is not taken.
   - `binding.json`: `GithubBinding` is `{repo, user, connectedAt}`; `readBinding` ignores and drops an older `coordinator`
     field; `github connect` writes none. `github status` shows `<repo> → Herdr <pane>` from the live registration, or
     `no live registered coordinator`, or the registered pid in no pane.
   - `spawnerLine(root)` is async and writes `coordinator` when the function holds for the job's project; since round
     1's F2, spawn's and continue's validate compute it and `createJob` takes it as `NewJob.spawner`. The Pi session and
     Herdr pane stay as hints for a person.
   - Registry (`src/registry.ts`): `NOT_COORDINATOR` declared by `github connect`, `resolve`, `review` and `work`;
     `GITHUB_NO_COORDINATOR` by `github ensure` and `deliver`; the summaries of `github connect` ("bind this project's
     GitHub origin to its registered coordinator") and `github ensure` ("check that the project's registered
     coordinator is live in a Herdr pane"); the internal section of `docs/commands.md` regenerated from the registry.
3. `LIMEN_COORDINATOR` ends (Change 3). Its entry in `src/config.ts` is `kind: "removed"` with the replacement "the
   project's coordinator registration, .limen/coordinator.json, which its start tool writes", so `limen status` lists
   a leftover one for removal; `COORDINATOR_SETS` no longer sets it, so the start tool's Pi gets no `LIMEN_*` name. The
   texts say what decides instead: `src/job/group-control.ts` (three messages) and `src/job/spawning.ts` name the
   coordinator the start tool runs; `bin/limen-group-fixture.mjs` drops the export and names the group-peer hook's
   registration; `docs/seat/README.md`, `docs/seat/agent-setup.md` (phase 7's echo and check, the live rule, phase 13's
   `FIX` row), `docs/setup.md` (the environment and step 6 with `NOT_COORDINATOR`), `docs/jobs.md`, `docs/remote.md`,
   `docs/groups.md` and `docs/commands.md`.
4. Session IDs (Change 4, Decision 2). `addCoordinatorSession(root, session)` refuses a session id that is no
   `SESSION_ID` with `BAD_DATA` (file `.limen/coordinator.json`, field `sessions`) before anything else (round 1's
   F4), checks the function, then under the
   registration's lock rereads the file and appends the session to a new optional `sessions` field (validated as Pi
   session ids) when the file is still the same registration (`pid` and `startedAt`) and lacks it. The wake hook calls
   it at every `session_start` through `sessionAdded` (outside the factory), chained after the earlier writes so the
   sessions keep their start order; the shutdown awaits it; a failure is a warning in the session's chat.
5. Refusal writer (Change 5, R-102 OP 7 (a)). `writeCoordinatorRefusal` makes `.limen/refusals` only when nothing stands
   there, then refuses with `BAD_DATA` a `.limen/refusals` that is a link or no folder, and a link or non-regular file
   at its own `<pid>-<born>.json`, and writes nothing; `afterRefusal` (`src/runtime/pi-api.ts`) then adds that reason to
   the refusal Pi shows.
6. Tests (Change 6) are listed under `## Proof`.

## Review round 1 fixes (Decision 7)

- F1 (finding 1, T-25 (1)): `ownJobScope()` in `src/runtime/launcher.ts`, beside `jobOfScope`, is the one owner of
  "the calling process runs in a job's scope"; `registeredCoordinator` (`src/runtime/coordinator-registration.ts`)
  and the sweep's `refuseInJob` (`src/runtime/sweeping.ts`) call it in place of their two copies. Test:
  `test/runtime/launcher.test.ts` → "ownJobScope names the job's scope this process's cgroup lies in, and nothing for a
  cgroup outside every job's scope"; `SWEEP_IN_JOB`'s own tests in `test/cli/sweep.test.ts` stay green.
- F2 (finding 4, T-38): `validateSpawn` (`src/job/spawning.ts`) and `validateContinue` (`src/job/continuation.ts`)
  compute `spawnerLine(root)` into their plans (`SpawnPlan.spawner`, `ContinuePlan.spawner`), and `createJob`
  (`src/job/creation.ts`) takes it as `NewJob.spawner`, so a damaged registration refuses with `BAD_DATA` before the
  jobs lock and any write. Tests: `test/cli/spawn.test.ts` and `test/cli/continue.test.ts` → "BAD_DATA: a spawn (a
  continuation) whose project holds a damaged coordinator registration exits 4 in its checks, before the jobs lock,
  and leaves the snapshot identical": the test holds the jobs lock, so a read in the apply ends in `LOCK_TIMEOUT`.
- F3 (finding 7, T-29 (3)): the old-binding test of `test/cli/github.test.ts` is two tests over one fixture
  (`boundWithPane`): "limen github status: reads a binding an older connect wrote with a pane and names the
  registration's pane" and "limen github connect: writes a binding an older connect wrote with a pane again without
  one".
- F4 (finding 8): `addCoordinatorSession` checks the id with the boundary module's `checkValue` and the validator the
  read uses (`matching(SESSION_ID, "a Pi session id")`) before `registeredCoordinator` and the lock. Test:
  `test/runtime/coordinator-registration.test.ts` → "BAD_DATA: adding a session id that is no Pi session id refuses
  before the registration's lock and writes nothing", which holds the registration's lock.

## Proof

From the repository root, on the final tree, by D-161 (a): the tests of the scope, `npx tsc --noEmit`, `check.mjs` and
Biome, not the gate. "gate env" means `node --test` run with `adrian-rebuild/tools/gate-env.mjs`'s environment
(private `TMPDIR`, git shim when needed), through a script of mine in the session's scratchpad; the counts are
`node --test`'s summary lines.

After round 1's fixes (F1–F4), the final tree:

- AC-1 `node --test test/runtime/coordinator-registration.test.ts`: exit 0; tests 12, pass 12, fail 0.
- AC-3 `node --test test/config.test.ts test/s8-groups.test.ts`: exit 0; tests 31, pass 31, fail 0.
- AC-4 `node --test test/hook/wake.test.ts test/integrations/coordinator-refusals.test.ts`: exit 0; tests 36, pass 36.
- Gate env: `test/cli/spawn.test.ts test/cli/continue.test.ts test/job/creation.test.ts test/runtime/launcher.test.ts
  test/cli/sweep.test.ts test/runtime/coordinator-registration.test.ts test/hook/wake.test.ts test/structure.test.ts
  test/registry.test.ts`: exit 0; tests 285, pass 285, fail 0.
- Gate env: `test/cli/github.test.ts test/integrations/github-claims.test.ts test/s10-doorbell.test.ts
  test/config.test.ts test/s8-groups.test.ts test/integrations/coordinator-refusals.test.ts test/s1-spawn.test.ts
  test/job/spawning.test.ts test/job/continuation.test.ts test/cli/group.test.ts`: exit 0; tests 160, pass 160 (AC-2's
  three files among them, its 79 tests with F3's split).
- `node --test test/job/creation.test.ts` after the last comment rewrap: exit 0; pass 2.
- `npx tsc --noEmit`: exit 0. `npx biome check --error-on-warnings .`: exit 0. `node adrian-rebuild/tools/check.mjs`
  after this file: exit 0, "0 errors". `npx biome check --error-on-warnings adrian-rebuild`: exit 0. Comment widths: no added comment line over 120 characters.

Before round 1 (the first `DONE`):

- AC-1 `node --test test/runtime/coordinator-registration.test.ts`: exit 0; tests 11, pass 11, fail 0.
- AC-2 `node --test test/cli/github.test.ts test/integrations/github-claims.test.ts test/s10-doorbell.test.ts`, gate
  env: exit 0; tests 78, pass 78, fail 0. In this shell outside the gate env (`TMPDIR` unset, so `/tmp`, mode 1777):
  exit 1, tests 78, pass 54, fail 24; every failure is a `github poll` that ends `GITHUB_CONFIG` with "unsafe owner or
  permissions on /tmp", the poller's check of its key's parents, which `gate-env.mjs` exists for (D-034: a run outside
  the gate's environment on this laptop is no evidence). None of these runs touched the poller's key check.
- AC-3 `node --test test/config.test.ts test/s8-groups.test.ts`: exit 0; tests 31, pass 31, fail 0.
- AC-4 `node --test test/hook/wake.test.ts test/integrations/coordinator-refusals.test.ts`: exit 0; tests 36, pass 36,
  fail 0.
- Other tests of the changed modules, gate env:
  - `test/job/creation.test.ts test/integrations/github-poller.test.ts test/integrations/github-doctor.test.ts
    test/seat/coordinator.test.ts test/job/group-cabinet.test.ts`: exit 0; tests 52, pass 52, fail 0.
  - `test/cli/github.test.ts test/s10-doorbell.test.ts test/s8-groups.test.ts test/s1-spawn.test.ts
    test/job/spawning.test.ts test/job/continuation.test.ts test/cli/group.test.ts`: exit 0; tests 122, pass 122.
  - `test/cli/spawn.test.ts test/cli/status.test.ts test/cli/continue.test.ts test/cli/sweep.test.ts
    test/runtime/foreign-work.test.ts test/hook/group-peer.test.ts test/integrations/coordinator-wake.test.ts`: exit 0;
    tests 171, pass 171.
  - `test/references.test.ts test/templates.test.ts test/help.test.ts test/registry.test.ts
    test/bin/limen-group-fixture.test.ts test/structure.test.ts`: exit 0; tests 139, pass 139.
  - After the last comment-only rewraps: `test/structure.test.ts test/registry.test.ts test/help.test.ts
    test/integrations/coordinator-refusals.test.ts test/integrations/github-poller.test.ts
    test/integrations/github-claims.test.ts test/integrations/github-doctor.test.ts test/s10-doorbell.test.ts`: exit 0;
    tests 156, pass 156.
- `test/integrations/github-doctor.test.ts` outside the gate env fails its existing test "the private poller state line
  passes a root of the state at 0710 or 0700 …" for the same `/tmp` parent (`safeParents`); in the gate env: exit 0,
  tests 10, pass 10.
- `npx tsc --noEmit`: exit 0, no output. `npx biome check --error-on-warnings .`: exit 0.
  `node adrian-rebuild/tools/check.mjs`: exit 0, "0 errors" (also after this file). `npx biome check
  --error-on-warnings adrian-rebuild`: exit 0, "Checked 36 files … No fixes applied."
- AC-8 `git grep -n 'LIMEN_COORDINATOR' -- src/integrations src/job hook seat bin templates docs
  ':!docs/seat/coordinator-handoff.ts'`: exit 1, no line. In `src` the one mention left is the removed entry of
  `src/config.ts`.
- Comment widths: `git diff -U0 -- src bin test hook` lists no added comment line over 120 characters, nor do the two
  new files.
- AC-9 (judgment), for the reviewer: no coordinator-only decision reads an environment variable or a stored pane: the
  four commands call `registeredCoordinator`, which reads the registration file, the platform's cgroup and process
  tree; the binding holds no pane; the pane is read only from the registration and used only as the target of
  `herdr agent prompt` and as text in `github status`, `github ensure` and connect's line. `spawnerLine`'s Pi session
  and Herdr pane are descriptive record text, no decision.
- Not run, by D-161 (a): AC-5 (`fails-before.mjs`) and AC-6 (the gate).

## Fails before

Round 1's fixes, each test run before its fix with the fix's code not yet written (logs in the session scratchpad):

- F1: `node --test test/runtime/launcher.test.ts` → exit 1; the file does not load: "SyntaxError: The requested module
  '../../src/runtime/launcher.ts' does not provide an export named 'ownJobScope'".
- F2: `--test-name-pattern='damaged coordinator registration' test/cli/spawn.test.ts test/cli/continue.test.ts`, gate
  env → exit 1; tests 2, fail 2, both with `[3, 'LOCK_TIMEOUT', false, …]` where `[4, 'BAD_DATA', true, …]` was
  expected: the registration was read only in the apply, after the jobs lock the test holds.
- F3: not run before (`HEAD`'s code is gone from this tree): at `HEAD` `github status` prints the binding's
  `coord:p0`, not the registration's `coord:p1`, and `github connect` refuses without the old variables; the main
  session's `fails-before.mjs` covers both.
- F4: `node --test --test-name-pattern='no Pi session id' test/runtime/coordinator-registration.test.ts` → exit 1;
  tests 1, fail 1: the call waited for the lock the test holds and ended in "… coordinator.json.lock is still held
  after 0.1 s by pid …" (`LOCK_TIMEOUT`), where `BAD_DATA` naming `sessions: expected a Pi session id` was expected.

The first `DONE`:

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-131.fails` →
exit 0, in the gate's environment (its own `TMPDIR`, so none of the `/tmp` failures of the plain shell below):
"test/cli/github.test.ts, test/config.test.ts, test/hook/wake.test.ts, test/integrations/coordinator-refusals.test.ts,
test/integrations/github-claims.test.ts, test/integrations/github-doctor.test.ts,
test/integrations/github-poller.test.ts, test/registry.test.ts, test/runtime/coordinator-registration.test.ts,
test/s10-doorbell.test.ts, test/s8-groups.test.ts, test/seat/coordinator.test.ts, test/job/creation.test.ts fail at
HEAD (exit 1)"; tests 222, pass 139, fail 83. After review round 1's fixes F1–F4 the same run → exit 0, three more
files (`test/cli/continue.test.ts`, `test/cli/spawn.test.ts`, `test/runtime/launcher.test.ts`, the tests of F1 and
F2) among 16 that fail at `HEAD`; tests 293, pass 206, fail 87. The main session's gates: 2195/2195 (452.6 s), then
after F1–F4 2200/2200 (621.3 s).

The implementer's runs at `HEAD` code with the new and changed tests in place, before the change (plain shell; logs in the session
scratchpad):

- `node --test test/runtime/coordinator-registration.test.ts`: exit 1; the file does not load: "SyntaxError: The
  requested module '../../src/runtime/coordinator-registration.ts' does not provide an export named
  'registeredCoordinator'".
- `node --test test/integrations/coordinator-refusals.test.ts`: exit 1; tests 5, pass 3, fail 2: "the writer refuses
  a .limen/refusals that is a link …" and "… that holds a link at this process's refusal file …", each
  "AssertionError [ERR_ASSERTION]: Missing expected rejection."
- `node --test test/config.test.ts`: exit 1; tests 24, pass 19, fail 5: the inventory, the exceptions and replacements,
  the new `ignoredSettings` test of `LIMEN_COORDINATOR`, and the two coordinator-environment tests (the entry was an
  exception and the start tool set it).
- `node --test test/hook/wake.test.ts`: exit 1; tests 31, pass 30, fail 1: "A-033: the hook of the registered
  coordinator adds each session it starts, a /new one too, to the registration", `registration.sessions` was
  `undefined`, expected `['wake-first-session', 'wake-second-session']`. Its sibling, "the hook of a session that does
  not descend from the registered coordinator leaves the registration as it is", passes before as after: it guards that
  the new write stays off for a non-coordinator, and fails only once a write ignores the function.
- `node --test test/job/creation.test.ts`: exit 1; tests 2, fail 2: the registered coordinator's spawn gave
  `'user adrianmalata, parent node-MainThread (pid …)'` (no `coordinator`), and a spawn with `LIMEN_COORDINATOR=1` and
  no registration gave `'coordinator, user adrianmalata, …'`.
- `node --test test/integrations/github-poller.test.ts`: exit 1; tests 7, pass 5, fail 2: both new answer tests end in
  `GITHUB_BINDING` "invalid GitHub binding", since `HEAD` requires a pane in the binding.
- `node --test test/integrations/github-doctor.test.ts`: exit 1; the file does not load: no export named
  `checkRegisteredCoordinator`.
- `node --test test/integrations/github-claims.test.ts`: exit 1; tests 8, pass 3, fail 5: every test that starts a
  claim's job from the registered coordinator, now without the variables, fails at `HEAD`'s binding or environment
  check.
- `node --test test/seat/coordinator.test.ts`: exit 1; tests 32, pass 31, fail 1: the start tool's environment held
  `LIMEN_COORDINATOR: "1"`.
- `node --test test/cli/github.test.ts`: exit 1; tests 69 at that time, pass 7, fail 62, among them the three
  `NOT_COORDINATOR` tests, `GITHUB_NO_COORDINATOR`, the old-binding connect test and the deliver-pane test; in this
  plain shell part of these fail on `/tmp` as well, so `fails-before.mjs` is the run that counts.
- `node --test test/s10-doorbell.test.ts`: exit 1; tests 1, fail 1 (plain shell, the same caveat).

## Deviations from the ticket

1. The shared walk lives in a new module, `src/platform/ancestry.ts` (`ancestorPids`), which both
   `coordinator-registration.ts` and `leadSession` import: the ticket says "shared with `leadSession`" and names no
   place; T-25 (2) moves shared code to the module of its concept, a process's ancestry. Its basename is unique.
2. New test file `test/job/creation.test.ts` for `spawnerLine` (Change 2's last item has no test in Change 6's list);
   basename unique. Both new files are untracked; the main session adds them.
3. Tests outside Change 6's list: `test/integrations/github-poller.test.ts` (the poller's comparison),
   `test/integrations/github-doctor.test.ts` (the doctor's line), `test/seat/coordinator.test.ts` (line 243, Limen's
   value of the marker; line 116, the hostile shell value, stays per Decision 6), `test/registry.test.ts`
   (`GITHUB_NOT_COORDINATOR` leaves `WITHOUT_CODE_TEST`, since no code throws it) and `test/plant.ts`
   (`registerThisProcess`, the helper the CLI and scenario tests register the test process with).
4. Two refusal codes: `NOT_COORDINATOR` (the function's, replacing `GITHUB_NOT_COORDINATOR` and three untyped
   `Error`s of resolve and connect) and `GITHUB_NO_COORDINATOR` (the doorbell's, replacing four untyped Herdr errors).
   The `UNTYPED` and catch-all ratchets only fall.
5. The answer's `coordinator` field changes from a pane id to `{pid, startedAt}`; an answer written before deployment is
   not taken by the new poller (the claim gets the usual 90 s notice and stays for inspection).
6. Change 5's "or holds one" is read as a link (or any non-regular file) at the writer's own file name, which is what
   the readers refuse per entry; a link elsewhere in the folder does not stop the writer.
7. Migration says "the next `github connect` or poller write leaves the field out": only `github connect` writes
   `binding.json`; the poller writes nothing in the project (A-062).
8. Docs beyond the lines Decision 4 lists, since they described what R-131 changes: `docs/remote.md`'s table row,
   example block, the "same warm coordinator pane" for several projects (each project now has its own registered
   coordinator), the `ensure` comment, the Herdr liveness rule and the answer's check; `docs/seat/agent-setup.md`'s live
   rule and phase 13 row; `docs/setup.md`'s step 6; the registry summaries of `github connect` and `github ensure`.

## Unmeasured

No metric of `plan.md` → `## Measurement` (M-01–M-13) measures this ticket. What only the seat shows is in its
Migration, step 5.4: a real `/new` adding the second session id, `limen github resolve` refused outside the coordinator
and accepted in it, the doorbell prompting the registration's pane, and `limen status` listing a leftover
`LIMEN_COORDINATOR`.

## Open points

1. `templates/modules/github/manual.md` ("this registered Herdr coordinator", "Use the registered project root
   explicitly even when this tab is in another repository") and `templates/modules/github/reviewer.md` ("The registered
   Herdr coordinator") are role-prompt text, unchanged (T-09, T-14); the second sentence's case, one coordinator for
   several projects, now refuses with `NOT_COORDINATOR`. Options: (a) a later prompt ticket rewords them (recommended:
   prompt sentences change only with their own source and budget); (b) reword here.
2. The poller reads `.limen/coordinator.json` through the group's read access to `.limen/` (2750 after connect); the
   file's mode is the start tool's `0666` less its umask, as for the job records the poller already reads, and the
   doctor checks no ACL for it. Step 5.4 could add `sudo -u limen-github cat $PROJECT_DIR/.limen/coordinator.json`.
3. An answer recorded by a coordinator that then ends or restarts before the poller's next pass is no longer taken
   (the binding's pane survived a restart in the same pane); the claim then waits for inspection. A rare window; noted.
4. `hook/wake.ts`'s factory keeps its `biome-ignore … split pending` suppression although its `session_start` handler
   changed by two lines; the new logic sits in `sessionAdded` outside the factory, and splitting the factory is beyond
   this ticket (T-27 (1)'s ratchet asks for it).
5. Not run here: the gate and `fails-before.mjs` (the main session's), for round 1's fixes too.
