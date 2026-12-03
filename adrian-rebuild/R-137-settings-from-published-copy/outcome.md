<!-- PL: Wynik R-137 (3.12 w nocy, na `a695a1e`; recenzja zamknięta po trzech rundach, bramka 2487/2487): `limitsText` czyta `limits.json` tylko z kopii opublikowanej (`limitsFile` przez `promptRoot`), więc przełączniki modułów i limity — w wrapperze, hookach, pomocy, keeperze, pollerze i alertach — nie pochodzą już z checkoutu; bez kopii `NO_PUBLISHED_COPY` (kod 4), pomoc wtedy pokazuje każdy moduł jako `[off]`, a działający job kończy się jako `failed`, `internal`. Limit linii `test/` czyta wizję kopii, a `MODULE_OFF`, `LIMITS_UNREADABLE` i odmowa `TEST_LINE_CAP` wskazują plik kopii i `land-owner`. `limen migrate` raportuje pliki właściciela, `spec/build.md` i przełączniki różniące checkout od kopii albo od HEAD (nowy moduł `src/project/owner-drift.ts`); poller traci prawa do `.agents/` checkoutu; teksty i testy poprawione. Poprawki rundy 1 (Decyzja 10): `NO_PUBLISHED_COPY` rozpoznaje workspace po wpisie `.git` (lstat) bez uruchamiania gita i mówi, że kopia trzyma też ustawienia, komunikaty modułu group i spawnu lidera wskazują przełącznik w kopii i `land-owner`, test raportu migracji podzielony na trzy, a `docs/setup.md` mówi, że modułu workspace nie da się włączyć bez kopii; poprawki rundy 2 (Decyzja 12) dzielą test raportu bez kopii na dwa (różnice plików i przełączników względem HEAD) i przepisują niejasne zdanie nagłówka `src/project/modules.ts` (przebiegi w `## Tests run`). Sekcja `## Fails before` należy do sesji głównej. -->
# R-137 outcome

## Done

1. Change 1, one reader through the copy: `src/project/limits.ts` gains `limitsFile(root)`, `join(promptRoot(root),
   PLANT_LIMITS)`, the one path of the file, and `limitsText` reads only that path, so every caller of `plantLimits`,
   `limitMs`, `limitCount`, `modulesOn`, `moduleOn` and `requireModule` reads the copy (the help marks, the context
   message, the coordinator's hook set, `setUpJob`, the wrapper's tool cap and stall window, the wake grace of the
   alerts, the handoff hook, the keeper, spawn, continue and the GitHub poller). No reader falls back to the checkout;
   no copy throws R-133's `NO_PUBLISHED_COPY`. The parser became `limitsOf(text)` (pure), which `plantLimits` and the
   migration report share. Where the exit 4 shows: a module's command and spawn, continue and keeper end there before
   any write (`requireEntryModule`, `requireJobModules`, as R-133's validate); a coordinator hook factory throws, which
   Pi reports as an extension error (`ownHooks`); the poller names the project failed (its existing catch); the alerts'
   run names it (`noCoordinatorAlert`); the wrapper's `runningLimit` now ends a running job whose copy went `failed`,
   kind `internal`, naming the copy, as it did for `LIMITS_UNREADABLE` (Deviation 2); the general help marks every
   module `[off]` where `missingCopy` finds no copy, outside every project too (Deviation 1).
2. Change 2: `landTestCap(root, repository, tip)` reads `spec/vision.md` through `projectText(root, …)`, the copy's
   file, no longer `git show HEAD:spec/vision.md` of the target (Decision 6); a land with no copy ends
   `NO_PUBLISHED_COPY` in its validate. The refusal now reads "Remove N test lines in this branch; only the owner
   raises the cap, in spec/vision.md through the owner channel's land-owner." (AC-6: "ask Adam" is gone).
3. Change 3: `MODULE_OFF` reads `the <m> module is off in this project; the owner switches it on in
   <copy>/.agents/limen/limits.json ("modules": {"<m>": true}) through the owner channel's land-owner`, `next` null;
   `LIMITS_UNREADABLE` reads `<copy>/.agents/limen/limits.json cannot be read: <reason>; the owner changes it through
   the owner channel's land-owner`. The ignored-entry messages (`BAD_DATA` of one entry, the job log) keep the
   relative name `.agents/limen/limits.json`.
4. Change 4: new module `src/project/owner-drift.ts` (basename free, Decision 9): `ownerDrift(root)` and
   `driftLines(drift)`. With a copy it compares every owner file (`isOwnerPath`) and `spec/build.md` that Git does not
   ignore in the checkout (`checkoutFiles`: tracked, a lost tracked file included, and untracked) or that the copy
   holds (a walk of the copy), by `lstat` on both sides (bytes of a file, a link's target, another kind); without a
   copy it takes `git diff --name-status --no-renames HEAD` and the untracked files (`headChanges`, `untrackedFiles`,
   new in `src/project/git.ts` with `checkoutFiles` and `fileAtHead`); a repository with no commit lists every such
   checkout file. Switches: the modules the checkout's limits file switches on and the reference's (copy file or
   `HEAD:` blob) does not, both parsed by `limitsOf`. Lines, after the module lines of `limen migrate` and
   `--dry-run`: `differs from the published copy: <path>`, `…, which only the checkout holds`, `…, which the checkout
   lacks`, `differs from the published copy: module <m> is on only in the checkout`, and the same with `HEAD`; none when
   nothing differs; a root that is no Git repository prints `owner files: not compared, since <root> is no Git
   repository, so it has no published main and no HEAD`. Paths are shown escaped (`shownField`). The drift is read
   before the migration's first write. The module line now ends `… through the owner channel's land-owner`.
5. Change 5: `limen workspace init`'s module step and a workspace's spawn end `NO_PUBLISHED_COPY` with R-133's
   workspace sentence; `test/cli/workspace.test.ts` and `test/cli/spawn.test.ts` assert it; `docs/setup.md`
   (Adjacent-repository workspaces, Modules) says a workspace without Git has no published copy, so its module cannot
   be switched on; the registry's comment on `workspace init` says so.
6. Change 6: `seat/github-setup.ts` `grantsOf` no longer grants `--x` on `.agents/`, `.agents/limen/` nor `r--` on the
   limits file, and the plan's `unlimited` list and its "has no .agents/limen/limits.json" note are gone; its header
   and its last line (the owner switches the module through `land-owner`) follow; `docs/remote.md` step 4 says the
   poller needs no right on the checkout's files since the copy is world-readable; `docs/seat/README.md` the same.
7. Change 7, texts: comments of `src/project/limits.ts`, `src/project/modules.ts`, `src/config.ts`, `src/project/git.ts`
   (`projectRootAt`), `src/runtime/hook-set.ts` (`sessionRoot`, `ownHooks`), `src/main.ts`, `src/runtime/wrapper.ts`,
   `src/job/migration.ts`, `src/integrations/github-poller.ts`, `seat/alerts.ts`, `src/registry.ts`,
   `src/runtime/context-message.ts` (`projectText` serves the cap too); `docs/jobs.md` (Plant limits: an edit reaches a
   running job once published; the migration report), `docs/setup.md` (start, Modules, start tool step 3, workspaces,
   Owner files), `docs/commands.md` (the exit-4 row; land's `TEST_LINE_CAP`), `docs/remote.md`, `docs/seat/README.md`,
   `docs/seat/agent-setup.md`, `docs/groups.md`, `docs/picture.md`, `CONTRIBUTING.md`, `README.md`; `limen init`'s last
   line (`src/project/setup.ts`) says the files are read only from the published copy once the owner channel publishes
   `main`. AC-6's `git grep` finds nothing.
8. Change 8, tests: `test/project/limits.test.ts` (from the copy while the checkout says otherwise; no copy; the
   `LIMITS_UNREADABLE` message; every fixture published), `test/project/modules.test.ts` (from the copy; the
   `MODULE_OFF` message; no copy), `test/runtime/wrapper.test.ts` (limits changed by `republish`; a checkout edit
   changes no cap; a copy gone mid-run), `test/cli/keeper.test.ts` (the `Map:` line from the copy),
   `test/cli/land-refusals.test.ts` (the refusal names `land-owner`; the cap from the copy against a raised HEAD; no
   copy), `test/cli/migrate.test.ts` (against the copy, against HEAD, a workspace; the switch line),
   `test/cli/workspace.test.ts`, `test/cli/github.test.ts` (the poller skips a switch only the checkout holds; the
   copy's file in `LIMITS_UNREADABLE` and `MODULE_OFF`), `test/seat/github-setup.test.ts` (no right on the limits
   file), `test/help.test.ts` (marks from the copy; no copy). `test/plant.ts` gains `testCopyRoot(t)`, the folder of
   an in-process test's copies, which this process's `LIMEN_COPY_ROOT` names for the test.
9. Review round 1 fixes (`ticket.md` → Decision 10):
   - F1: `noPublishedCopy` (`src/project/published-copy.ts`) tells a workspace by `workspaceByEntries(root)`, new in
     `src/project/git.ts`: no entry `.git` at the root, taken with `lstat` (a worktree's file `.git` counts as Git),
     and `.agents/limen` there; it runs no git, so the poller's and the alerts' accounts never call a Git project a
     workspace because git's ownership check fails for them. `workspaceRoot` and its other callers are unchanged. New
     test in `test/project/published-copy.test.ts` (a repository's `.git` folder and a worktree's `.git` file, with
     every git call failing through a `GIT_DIR` that names no repository).
   - F3: the four messages (`src/job/spawning.ts` `claimsOwnerFacingLead`, `src/job/group-control.ts`
     `GROUP_LEAD_ONLY`, `GROUP_NO_LEAD`, `GROUP_LEAD_HOOK`) say the group hook loads only while the group module is on in
     `switchPlace("group")`, new in `src/project/modules.ts`: `the published copy's .agents/limen/limits.json
     ("modules": {"group": true}), which the owner changes through the owner channel's land-owner`; the reload hint
     waits for the switch to be published. `NO_PUBLISHED_COPY` now reads "Limen reads a prompt's project files and the
     settings of .agents/limen/limits.json only from that copy". No test asserted those texts, so the `GROUP_NO_LEAD`
     test (`test/cli/group.test.ts`) asserts the new words, and a new `SPAWN_LEAD_ROLE` test (`test/cli/spawn.test.ts`)
     does for spawn; with its own `CODE: …` test, `SPAWN_LEAD_ROLE` leaves `WITHOUT_CODE_TEST` in
     `test/registry.test.ts` (that list may only shrink).
   - F4: the migrate test of the copy report is three tests: the clean run with no line, the file drift (owner files and
     `spec/build.md`, no other file) and the switch drift (a plant whose copy switches `github` on, the checkout `github`
     and `group`: only `group` is named).
   - F5: `docs/setup.md` → Adjacent-repository workspaces says the module cannot be switched on until a workspace has a
     published copy, which the owner channel makes only of a Git repository's published `main`; the four steps are
     gone, and the `--repo` paragraph is said of a workspace whose copy switches the module on.
10. Review round 2 fixes (`ticket.md` → Decision 12):
   - F6: the migrate test of the report without a copy is two: the file drift and the switch drift against `HEAD`.
   - F7: the `src/project/modules.ts` header sentence on the refusals that need a module is rewritten to parse.

## Proof

All from the repository root on the final tree unless said; every `node --test` here ran without the gate's private
`TMPDIR` (D-161 (a): the full gate is the main session's).

- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings .` → exit 0 (383 files).
- `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors, 511 PL summaries, this file's included).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- AC-1: `node --test --test-concurrency=4 --test-timeout=180000 test/project/limits.test.ts
  test/project/modules.test.ts test/runtime/wrapper.test.ts test/cli/keeper.test.ts` → exit 0; 64 tests, 64 pass.
- AC-2: `node --test --test-concurrency=4 --test-timeout=180000 test/cli/land-refusals.test.ts
  test/cli/migrate.test.ts test/cli/workspace.test.ts test/help.test.ts test/seat/github-setup.test.ts` → exit 0; 93
  tests, 93 pass. With `test/structure.test.ts` (the basename of `owner-drift.ts`) in the same run: 174 tests, 174 pass.
- AC-6: `git grep -n 'ask Adam\|applies to running jobs too' -- src docs` → no line (exit 1).
- `node --test test/cli/github.test.ts` → exit 1; 81 tests, 56 pass, 25 fail: every `github poll` test (and `github
  work` on a fork's claim, which polls first), each on `unsafe owner or permissions on /tmp`, the poller's refusal of
  a state below the world-writable `/tmp`, which only the gate's private `TMPDIR` avoids (R-058 `outcome.md` → Open
  point 1); the four poll tests I ran before changing `src/` failed the same way (`GITHUB_CONFIG`, that message). Its
  `MODULE_OFF: github status …` passes. `test/s10-doorbell.test.ts` fails directly at its first poll with exit 4; its
  poller state lies in the plant's folder under `/tmp`, as `test/cli/github.test.ts`'s does; the gate runs both.
- Every other test file of the repository ran once in batches of `node --test --test-concurrency=4
  --test-timeout=180000 …`; each failure there was a fixture that read the checkout or no copy, changed as Deviation 4
  lists, and each such file ran again to exit 0 on the final tree. Left apart: the TMPDIR cases above and
  `test/integrations/github-doctor.test.ts`'s "the private poller state line passes a root of the state at 0710 or 0700
  and asks to repair one at 0750", which fails directly on the same `/tmp` parent (it reads no project file).

Pre-change runs (mine, on `a695a1e`'s `src/` with the changed tests laid over it, before I changed `src/`):
- `node --test --test-reporter=spec test/project/limits.test.ts test/project/modules.test.ts` → exit 1; 21 tests, 15
  pass, 6 fail: both `A-011` tests (`[ 2, Set(1) { 'github' } ]` against `[ 40, Set(1) { 'group' } ]`; `[ 'github',
  'picture' ]` against `[ 'group' ]`), both `NO_PUBLISHED_COPY` tests ("the read returned"), the `LIMITS_UNREADABLE`
  message (`.agents/limen/limits.json cannot be read: EISDIR…`) and the `MODULE_OFF` message.
- `node --test --test-reporter=spec test/help.test.ts test/seat/github-setup.test.ts test/cli/workspace.test.ts` → exit
  1; 38 tests, 33 pass, 5 fail: the two new help tests (marked `[on]`), both github-setup tests (the grants on
  `.agents/`, `.agents/limen/` and `limits.json`), and the workspace `NO_PUBLISHED_COPY` test (`[ 0, { class: 'ok' …
  }, false, false, true ]`).
- `node --test --test-reporter=spec --test-name-pattern="TEST_LINE_CAP|A-011|MODULE_OFF: keeper of a workspace|published
  copy|HEAD|workspace without Git|NO_PUBLISHED_COPY: a workspace spawn|MODULE_OFF: a researcher|MODULE_OFF: a workspace
  spawn" test/cli/land-refusals.test.ts test/cli/keeper.test.ts test/cli/migrate.test.ts test/cli/spawn.test.ts` →
  exit 1; 13 tests, 5 pass, 8 fail: the keeper's `A-011`, both `TEST_LINE_CAP` tests, the three migrate report tests,
  the researcher `MODULE_OFF` message and the workspace spawn `NO_PUBLISHED_COPY`; the workspace fixtures of keeper
  and spawn pass, as fixture changes do.
- `node --test --test-reporter=spec --test-name-pattern="NO_PUBLISHED_COPY|A-011|becomes unreadable"
  test/runtime/wrapper.test.ts` → exit 1; 3 tests, 3 fail: the unreadable file's detail names the relative path
  (`[ 'internal', false, …]`); with the copy gone the job ends `done`; the checkout's `{"toolCalls":1}` ends the job
  `tool-cap`.
- After those runs I changed two assertions of the new tests, neither of which passes at `a695a1e`: the cap test now
  checks the refusal's `spec/vision.md caps it at 5.` (the info line is not in the refusal's text), and the migrate
  workspace line's words; and I added "NO_PUBLISHED_COPY: land of a done job with no published copy …", which at
  `a695a1e` lands (its cap read was `git show HEAD:`). The main session's `fails-before.mjs` run is the one that counts.

## Tests run

Review round 1 fixes (Decision 10), from the repository root, without the gate's private `TMPDIR` (D-161 (a)):
- F1's test before the fix (written first, `src/` unchanged): `node --test --test-reporter=spec
  --test-name-pattern="NO_PUBLISHED_COPY" test/project/published-copy.test.ts` → exit 1; 4 tests, 3 pass, 1 fail:
  "NO_PUBLISHED_COPY: a root with an entry .git, a folder or a worktree's file, is no workspace even where git fails",
  `actual: [ 'NO_PUBLISHED_COPY true', 'NO_PUBLISHED_COPY true' ]` against `expected: [ 'NO_PUBLISHED_COPY false',
  'NO_PUBLISHED_COPY false' ]`: with git failing, `workspaceRoot`'s `git rev-parse` called both Git roots a workspace.
- After the fix: `node --test --test-reporter=spec test/project/published-copy.test.ts` → exit 0; 19 tests, 19 pass.
- `npx tsc --noEmit` → exit 0.
- `node --test --test-concurrency=4 --test-timeout=180000 test/project/published-copy.test.ts
  test/project/modules.test.ts test/cli/migrate.test.ts test/cli/group.test.ts test/cli/spawn.test.ts
  test/cli/workspace.test.ts` → exit 0; 124 tests, 124 pass.
- `node --test --test-concurrency=4 --test-timeout=180000 test/structure.test.ts test/references.test.ts
  test/s1-spawn.test.ts test/s8-groups.test.ts test/cli/keeper.test.ts test/seat/alerts.test.ts test/registry.test.ts
  test/help.test.ts` → exit 1; 243 tests, 242 pass, 1 fail: "T-28 (1): every declared code has a test named CODE: …,
  except the listed ones, and no listed one has", `SPAWN_LEAD_ROLE` missing from the actual list: the new
  `SPAWN_LEAD_ROLE` test of F3 proves that code, so it leaves `WITHOUT_CODE_TEST`. The spec output was cut, so the same
  command ran once more with `--test-reporter=dot` to read the failure: exit 1, the same one failure.
- After removing `SPAWN_LEAD_ROLE` from that list: `node --test --test-reporter=dot test/registry.test.ts` → exit 0;
  `node --test test/registry.test.ts | tail -n 8` → 34 tests, 34 pass.
- `npx biome check --error-on-warnings .` → exit 0 (383 files).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0 (36 files).
- `node adrian-rebuild/tools/check.mjs` → exit 1 twice (the second run after this file's last edit), the same one
  error each time, outside this round's files: "adrian-rebuild/plan.md:
  R-126: deployment step 5.17 does not name R-126". R-126's row names step 5.17 in its `Seat` column, and the main
  session's rewrite of step 5.17 after round 1 (`git diff HEAD -- adrian-rebuild/plan.md`, a reserved path) dropped
  "(R-126)" from it. The other checks pass, this file's PL summary among the 512. After Decision 11 put "(R-126)"
  back (the main session): `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors.
- Not run here: `test/cli/github.test.ts` (the poller's `NO_PUBLISHED_COPY` path through `noPublishedCopy`), which
  needs the gate's private `TMPDIR` (Decision 8); the main session's gate runs it.

Review round 2 fixes (Decision 12), from the repository root, without the gate's private `TMPDIR` (D-161 (a)); they
change no behaviour, so no run fails before them:
- `node --test test/cli/migrate.test.ts test/project/modules.test.ts` → exit 0; 43 tests, 43 pass, the two split
  tests "with no published copy the report names each owner file in which the checkout differs from HEAD, and none
  whose edit is committed" and "… names each module switched on only in the checkout, and none HEAD switches on too"
  among them.
- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings src/project/modules.ts test/cli/migrate.test.ts` → exit 0 (2 files).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0 (36 files).
- `node adrian-rebuild/tools/check.mjs` → exit 0 (0 errors, 512 PL summaries), after this file's last edit.

## Fails before

The main session's run (AC-3) after review round 2's fixes, after the gate (AC-4: `node adrian-rebuild/tools/gate.mjs
--out node_modules/.rebuild-review/R-137.gate` → exit 0, 2487 tests, 2487 pass, 525.3 s, `test/cli/github.test.ts`
included in its private `TMPDIR`): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-137.fails` → exit 0: the same 30 files, 762 tests, 726 pass, 36 fail: F6 split the
report test without a copy in two, both failing at `a695a1e`. After round 1's fixes (gate 2486/2486, 526.1 s): at
`a695a1e` with the changed files under `test/` laid over it, the
30 test files fail as one run (exit 1): 761 tests, 726 pass, 35 fail: the 31 of the run before the fixes (below), with
F4's split migrate tests, F1's "a root with an entry .git … is no workspace even where git fails"
(`test/project/published-copy.test.ts`), and F3's new message tests (`test/cli/spawn.test.ts`'s `SPAWN_LEAD_ROLE`,
`test/cli/group.test.ts`'s words, `test/registry.test.ts`'s list of codes without their own test). Before the fixes,
after the gate (2482/2482, 526.1 s): 28 test files, 705 tests, 674 pass, 31 fail, each failing for the missing switch:
- the copy over the checkout: the limits and switches (`test/project/limits.test.ts`, `test/project/modules.test.ts`),
  the job's tool cap (`test/runtime/wrapper.test.ts`), the keeper's map line, the help marks, the poller's skip
  (`test/cli/github.test.ts`), the test-line cap on `main` (`test/cli/land-refusals.test.ts`);
- `NO_PUBLISHED_COPY`: the limits read, `requireModule`, a running job whose copy goes, land, a workspace's spawn and
  `limen workspace init`;
- the messages: `MODULE_OFF` (four tests) and `LIMITS_UNREADABLE` (two) name the copy's file and `land-owner`;
  `TEST_LINE_CAP` names the owner channel's `land-owner`;
- the report (`test/cli/migrate.test.ts`): against the copy, against `HEAD`, a workspace with neither, and the three
  module-evidence tests whose expected lines now hold the comparison line;
- `test/seat/github-setup.test.ts`: no right on `.agents/` or the limits file (two tests).
The other changed test files pass at `a695a1e` by design: their change is a fixture that publishes the copy or points an
in-process run at it (Deviation 4), keeping each test's mechanism.

## Deviations

1. The general help reads the copy's switches, and where there is no copy, outside every project or in a project not
   yet published, it marks every module `[off]` and exits 0 (`switchesAt` asks `missingCopy` first), instead of ending
   with `NO_PUBLISHED_COPY`: the help only reads, its golden "outside every project … each module [off]" stays, and a
   help that exits 4 in every unpublished repository would leave a user no usage text; a module's command there still
   ends `NO_PUBLISHED_COPY`. R-133's `limen status` line is the precedent of a read that names the missing copy and goes
   on. A damaged link still fails the help with `BAD_DATA`.
2. The wrapper's `runningLimit` also catches `NO_PUBLISHED_COPY` and ends the running job `failed`, kind `internal`,
   with the message that names the copy, as for `LIMITS_UNREADABLE`, with a test: without it a copy gone mid-run threw
   from the tool-start handler into the "log write failed" path that R-044 Decision 20 G2 removed.
3. `land` refuses with `NO_PUBLISHED_COPY` without a copy (the cap's read), so `docs/commands.md`'s exit-4 row now
   names `land` and every command of a module beside R-133's spawn, continue and start tool; with a test.
4. Fixture-only changes outside Change 8's list, each keeping its test's mechanism by publishing the edit
   (`republish`, or `testCopyRoot` for an in-process test): `test/cli/continue.test.ts`, `test/cli/status.test.ts`,
   `test/s1-spawn.test.ts` (a workspace's copy before `workspace init`, and again after a switch), `test/cli/group.test.ts`
   (`MODULE_OFF`/`LIMITS_UNREADABLE` texts; the in-process wait names the copy folder), `test/job/group-control.test.ts`,
   `test/hook/group-peer.test.ts`, `test/hook/handoff.test.ts`, `test/hook/statusline.test.ts` (its coordinator now runs
   in a temporary published project, not in the checkout the tests run from), `test/runtime/pi-api.test.ts`,
   `test/runtime/job-setup.test.ts`, `test/job/landing.test.ts` (in-process lands read the plant's copy),
   `test/boundary.test.ts`, `test/hook/communication.test.ts`, `test/s3-finish-wake.test.ts`,
   `test/s9-housekeeping.test.ts` (40 workspaces get a copy), `test/seat/alerts.test.ts` (the wake grace from the copy)
   and `test/s6-keeper.test.ts` (the cwd of `picture build --dir` is a published folder beside the plant, since the
   plant's parent cannot be copied into its own folder of copies).
5. The ignored-entry messages keep `.agents/limen/limits.json` (relative), only `LIMITS_UNREADABLE` and `MODULE_OFF`
   name the copy's file (Change 3 names those two).
6. The drift report compares with the copy by its own read of both trees (`lstat`, bytes, link targets), and with HEAD
   through `git diff --name-status`; files Git ignores in the checkout are not listed, and a folder that is no Git
   repository gets the one "not compared" line even if a test gave it a copy (on the seat a workspace has none, D-181
   (3)). It reads the checkout's limits file as data to compare, never as a setting.
7. `seat/github-setup.ts` removes the grant from new installs only: it does not remove the ACL entries an earlier run
   left on the seat's `.agents/`, `.agents/limen/` and limits files (Open point 2).
8. Texts beyond Change 7's list, where they named the checkout's file: `seat/github-setup.ts`'s last line,
   `docs/commands.md` (exit-4 row, land's `TEST_LINE_CAP`), and the comments of `src/main.ts`, `src/runtime/wrapper.ts`,
   `src/job/migration.ts`, `src/integrations/github-poller.ts`, `seat/alerts.ts`, `src/registry.ts`,
   `src/runtime/context-message.ts`.
9. F1 (round 1): `workspaceByEntries` keeps `workspaceRoot`'s second condition, `.agents/limen` at the root, beside the
   `lstat` of `.git` that Decision 10 names, so a folder with neither (the root `projectRootAt` falls back to outside
   every project) is still not called a workspace. It checks `.git` first, so for a Git project it never looks below
   `.agents/`, on which the poller has no right since Change 6.
10. F3 (round 1): the four messages name the copy's limits file by words, "the published copy's
   .agents/limen/limits.json", not by its absolute path as `MODULE_OFF` does: `claimsOwnerFacingLead` and
   `GROUP_LEAD_ONLY` run before any project root is known (a job's root would be its worktree, whose copy is no copy),
   and a refusal that read the copy for its text would end `NO_PUBLISHED_COPY` instead of itself. The words live once,
   in `switchPlace` of `src/project/modules.ts`, the module policy. Two files outside Decision 10's list follow from
   its tests: `test/cli/spawn.test.ts` (the new `SPAWN_LEAD_ROLE` test) and `test/registry.test.ts` (the code leaves
   `WITHOUT_CODE_TEST`, whose comment now counts three codes proved inside other tests).

## Open points

1. `plan.md` → `## Deployment` 5.17 said the setup "grants the poller the read of each project's
   `.agents/limen/limits.json` (R-126)"; the main session rewrote it (the poller reads the copy, the setup grants no
   right on the checkout's `.agents/` or limits file, root removes the old rights), keeping "(R-126)" (Decision 11).
2. On the seat, the ACL entries an earlier `seat/github-setup.ts install` (or step 4.9 by hand) set for `limen-github` on
   each project's `.agents/`, `.agents/limen/` and limits file stay until root removes them (`setfacl -x
   u:limen-github …`); they grant reads the poller no longer needs.
3. With no copy, every coordinator hook's factory now throws (`ownHooks` reads the group switch), not only the
   communication hook's handlers; the start tool refuses before Pi starts (R-133), so only a copy that goes while a
   coordinator runs meets it, at its next `/reload` or new session.
4. The ignored-entry messages of the limits file and the job log name the relative `.agents/limen/limits.json`, not the
   copy's path (Deviation 5).
5. `test/cli/github.test.ts`, `test/s10-doorbell.test.ts` and one `test/integrations/github-doctor.test.ts` test need
   the gate's private `TMPDIR`, so their new and changed poll tests ran here only up to that refusal; the gate (AC-4)
   runs them.
6. Review round 2, note 5 (no change, `review.md`): with a copy the report compares the worktree's raw bytes with the
   copy's, so git eol or smudge filters could list a file whose `HEAD` text equals the copy; such a line over-reports
   and hides nothing.
7. Review round 3, note 1 (no change, D-092; to R-062's notes): the test-line cap reads the copy's `spec/vision.md`
   through `readOptional`, which catches every error, so a vision that exists but cannot be read switches the cap off
   without a word, as the old `git show HEAD:` read did; R-062's `testLineCap` in `limits.json` replaces the read.
8. Review round 3, note 2 (no change, D-092): the comment above the workspace-spawn `NO_PUBLISHED_COPY` test in
   `test/cli/spawn.test.ts` says "whatever its folder's own limits file says", while its fixture switches nothing on;
   `test/cli/workspace.test.ts` covers a folder that switches the module on.

## Unmeasured

- That on the seat the poller's account reads each project's github switch from the published copy with none of its
  old rights on the checkout: `unmeasured`, no M-NN measures it; deployment step 5.17 (after Open point 2's cleanup)
  shows `limen github doctor` and a poll pass.
- That step 5.1's `limen migrate --dry-run` on the real projects, before the owner channel's install, lists each owner
  file and switch whose checkout text differs from HEAD, and none once they are committed: `unmeasured`, no M-NN;
  deployment step 5.1.
- That a published change of `limits.json` reaches a running job's next limit read and the coordinator's switches
  (module texts of the next session's message, the hook set at `/reload`), and that a checkout edit reaches none:
  `unmeasured`, M-02 (one raw request per role shows the module parts) and deployment step 5.23.
