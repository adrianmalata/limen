<!-- PL: Wynik R-194: Pi dostaje dla każdego hooka plik wejściowy
`hook/entry/<hook>-entry.ts`, który ładuje moduł hooka natywnym `require` Node'a, więc jiti transpiluje tylko kilka linii
wejścia, a kod Limena ładuje się raz na proces, bez pamięci podręcznej na dysku; ścieżkę buduje jedna funkcja
`hookEntry`. Runda poprawek zmieniła cztery teksty, które kazały wczytać nowego Limena przez `/reload` (seat/deploy.ts,
README.md, docs/remote.md, odmowa GROUP_NO_LEAD), na ponowny start koordynatora narzędziem startu, z testami, które
padały przed zmianą. Bramka sesji głównej zielona (3652/3652), recenzja PASS w rundzie 1; efekt czasowy mierzy krok seata 8.4 (M-14). Stan:
zamknięty. -->

# R-194 outcome

## What was done

- Change 1: eight entries in the new folder `hook/entry/`, one per hook: `wake-entry.ts`, `communication-entry.ts`,
  `statusline-entry.ts`, `handoff-entry.ts`, `group-peer-entry.ts`, `finish-entry.ts`, `steering-entry.ts`,
  `rate-limit-entry.ts`. Each imports only `node:module`, makes `createRequire(import.meta.url)` and exports as its
  default the default export of `../<hook>.ts` loaded by that native require. Its comment says why: Pi's jiti keeps
  no module cache (fact 1), so jiti transpiles only the entry, and the entry needs no cache on disk (fact 2). The
  local is named `nativeRequire`, not `require`: jiti's CommonJS form of the file calls `require` for its own import.
  Pi's own example extension uses the same name for the same purpose
  (`examples/extensions/doom-overlay/doom-engine.ts` in the vendored Pi). The hook modules did not move.
- Change 2: `hookEntry(hook)` in `src/runtime/hook-set.ts` is the one place that names the file Pi gets for a hook.
  `coordinatorHooks()` (`src/runtime/coordinator-session.ts`) and the job wrapper (`src/runtime/wrapper.ts`, whose
  `HOOK` constant is gone) both use it.
- Change 3: `test/hook/entry.test.ts`, 12 tests:
  - every hook of each session kind has an entry that imports `node:module` alone;
  - one test per hook: a fresh Node process that requires the entry natively gets the same function as the hook
    module's default export;
  - `hookEntry` names each entry;
  - the coordinator's argv names the entries, then the bridge;
  - a spawned job's argv names exactly its set's entries.
- Change 4: `docs/jobs.md` ("The engine's flags") gives the entries and why. `docs/setup.md` (the no-file bullet and
  the coordinator's engine paragraph) and `docs/seat/README.md` (the start tool's "What it does") name the entries and
  link there. The sentence of fact 2 (`JITI_FS_CACHE=0`, `NODE_DISABLE_COMPILE_CACHE=1`) stays. A sentence after it
  says that the entries need neither cache and that a coordinator's process keeps the code it loaded, so a release
  reaches it at a fresh start, not at `/reload`.
- Tests the change broke, updated to the entries without weakening them:
  - `test/runtime/wrapper.test.ts`: the job's argv test now compares every `--extension` under `hook/` with
    `hookSet(job).map(hookEntry)`, so a hook module passed directly would still fail it;
  - `test/group-extensions.test.ts`: the member's hooks, `/hook/entry/<hook>-entry.ts`, once each;
  - `test/seat/coordinator.test.ts`: the start's full argv with the entries;
  - `test/structure.test.ts`, T-16: it now reads each entry the start tool passes and the hook module behind it.
    Reading only `coordinatorHooks()` would have scanned the entries alone, which hold no code.
- `src/runtime/start-times.ts`: its header comment said no module of one hook is shared with another. That is no
  longer true, so it now says the performance timeline holds either way.
- Decision 5 (the fix round): a coordinator's process keeps the hooks' code it loaded at its start, so the four texts
  that said `/reload` loads a new Limen now say to end the coordinator's Pi session and start it again with its start
  tool. A module switch still takes effect at `/reload`, so the texts about a switch did not change.
  - `seat/deploy.ts`: the `next` line after a deployment is now "next: end each coordinator's Pi session and run
    /usr/bin/node /opt/limen/seat/coordinator.ts start <project root> in its pane again, since /reload keeps the code
    its process loaded (adrian-rebuild/plan.md, ## Deployment, step 0.3)". The command comes from `COORDINATOR_START`
    (`src/runtime/coordinator-registration.ts`), the one place of the start command, which `seat/coordinator.ts`
    already imports.
  - `README.md`: "To update Limen, pull the package clone, then end the coordinator's Pi session and start it again
    with its start tool (link to `docs/setup.md#start-a-coordinator-in-a-herdr-pane`): its process keeps the Limen
    code it loaded at its start, also through `/reload`."
  - `docs/remote.md` (the GitHub doorbell's paragraph): "Reopen/reload that coordinator after a package upgrade" is now
    "After a package upgrade, end that coordinator's Pi session and start it again with the same start tool, …".
  - `src/job/group-control.ts`, `GROUP_NO_LEAD`: "so reload that pane once the switch is published or after updating
    the package" is now "so reload that pane once the switch is published; after updating the package, end its Pi
    session and run that start again, since /reload keeps the code its process loaded".
  - Tests that pin these texts follow. `test/seat/deploy.test.ts` (the newer-commit test) checked for `/reload` in
    stdout. It now checks for `run ${COORDINATOR_START} <project root> in its pane again`. The `GROUP_NO_LEAD` test of
    `test/cli/group.test.ts` pinned the text only up to "once the switch is published". Its pattern now also covers the
    new clause, up to "a limen job never registers as lead", and its name says so. No test pins `README.md` or
    `docs/remote.md`.

## Proof

Each command was run from the repository root on Node v26.13.1.

- Before the change: `node --test test/hook/entry.test.ts` exited 1, 1 test file failed:
  `SyntaxError: The requested module '../../src/runtime/hook-set.ts' does not provide an export named 'hookEntry'`.
- After Change 2, before the entries, the same command exited 1: tests 12, pass 2, fail 10.
  - The imports test failed on `no entry` for all eight hooks.
  - Each native-load test failed with `Error: Cannot find module '…/hook/entry/<hook>.ts'`.
  - The job test failed with `'failed' !== 'done'`, because the fake engine could not load the entries.
  - Each test failed for its own expected reason.
- AC-1: `node --test test/hook/entry.test.ts` exited 0: tests 12, pass 12. A fresh native load of the communication
  hook's whole graph took about 0.36 s, and each other hook took 0.11–0.20 s.
- AC-2: `node --test test/hook/wake.test.ts test/hook/communication.test.ts test/hook/finish.test.ts` exited 0: tests
  170, pass 170.
- AC-3: `node --test test/runtime/hook-set.test.ts` exited 0: tests 4, pass 4.
- The first run's scope run: 22 files, exit 0, tests 549, pass 549. Its first try exited 1 (tests 549, pass 548): the
  test `runtime remains dependency-free and TypeScript basenames stay unambiguous` failed (426 !== 434). Its 8
  duplicates were exactly the eight stray untracked files `hook/entry/<hook>.ts`, which Adrian removed (`ticket.md` →
  Decisions 3).
- Decision 5, before the change (the two tests changed first, the texts not yet):
  - `node --test --test-name-pattern="GROUP_NO_LEAD: group start with no registered lead" test/cli/group.test.ts`
    exited 1: tests 1, pass 0, fail 1. `AssertionError [ERR_ASSERTION]: The input did not match the regular
    expression …`, actual "… so reload that pane once the switch is published or after updating the package; a limen
    job never registers as lead".
  - `node --test --test-name-pattern="a newer commit of the branch is fetched" test/seat/deploy.test.ts` exited 1:
    tests 1, pass 0, fail 1. `AssertionError [ERR_ASSERTION]: run /usr/bin/node /opt/limen/seat/coordinator.ts start
    <project root> in its pane again is not in: …`, with stdout ending "next: /reload every coordinator session
    (adrian-rebuild/plan.md, ## Deployment, step 0.3)".
  - Each failed for its expected reason: the old text.
- Decision 5, after the change: `node --test test/seat/deploy.test.ts test/cli/group.test.ts` exited 0: tests 69, pass
  69.
- Scope run after the fix round: 25 files, exited 0: tests 630, pass 630, fail 0. The files are `test/hook/*.test.ts`
  (8 files: AC-1, AC-2 and the rest of `test/hook/`) and `test/runtime/hook-set.test.ts` (AC-3). Also `wrapper`,
  `group-extensions`, `seat/coordinator`, `structure`, `runtime/pi-api`, `bin/limen-group-fixture`, `s4-steering`,
  `runtime/roles`, `runtime/start-times`, `config`, `limit-registry`, `references` and `fake-engine`. And for Decision
  5: `runtime/coordinator-registration`, `seat/deploy` and `cli/group`.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-194.fails` exited 0, after
  the fix round. At HEAD the changed tests had tests 203, pass 195, fail 8:
  - `entry.test.ts` and `wrapper.test.ts` (no export `hookEntry`);
  - the three group-extensions tests and the start's argv test of `seat/coordinator.test.ts` (hook module paths);
  - the `GROUP_NO_LEAD` test and the deploy test of Decision 5 (the old texts).
  The first run's AC-5 had tests 134, fail 6, before the two files of Decision 5.
- AC-6: `npx biome check --error-on-warnings hook src/runtime test/hook` exited 0. The run also covered the other
  changed files: `seat/deploy.ts`, `src/job/group-control.ts` and the six other changed test files. It checked 64
  files. `node adrian-rebuild/tools/check.mjs` exited 0 (0 errors).
- `npx tsc --noEmit` exited 0, and `npx biome check --error-on-warnings adrian-rebuild` exited 0.
- AC-7: `git grep -n "createRequire" -- hook/entry` exits 1 while the entries are untracked, since git grep reads
  tracked files only. With `--untracked` it exits 0 and finds both lines in each of the eight entries. It holds once
  the entries are committed.
- AC-4 (the gate): not run, by D-161 (a); the main session runs it.
- Risk 1 (a top-level `await`): a scratch module outside the repository with one, loaded through an entry of the same
  form, ends with `ERR_REQUIRE_ASYNC_MODULE` and exit 1. So the native-load test catches it.

## Deviations from the ticket

1. The entries are named `hook/entry/<hook>-entry.ts`, not the ticket's example `hook/entry/<hook>.ts`. The test
   `runtime remains dependency-free and TypeScript basenames stay unambiguous` (`test/structure.test.ts`) requires
   every TypeScript basename to be unique, and the hook modules keep `hook/<hook>.ts`.
2. `docs/setup.md` § Install, step 1: "After `git pull` on the clone, `/reload` the coordinator" became "start the
   coordinator again with its start tool". With the entries, `/reload` reruns the hooks' factories with the code the
   process loaded at its start, because Node's module cache lasts as long as the process. Before, a `/reload` made
   Pi's jiti transpile the files again. This is the rule that Decision 5 later set for the four other texts. The
   sentence is in a doc that Change 4 names, but not in the place that Change 4 names.
3. The test of the job's argv is in both `test/hook/entry.test.ts` (Change 3 puts it there) and
   `test/runtime/wrapper.test.ts` (updated, since it broke). The two assert the same list.
4. The fix round (Decision 5) extended the `GROUP_NO_LEAD` test of `test/cli/group.test.ts` and changed its name.
   Its pattern stopped before the changed clause, so if the test had only followed the text, nothing would have
   failed before the change (T-28 (4)). The pattern now covers the new clause, and the name adds "a new start after
   an update".

## Unmeasured

- M-14 (seat step 8.4): the start times of a coordinator and a job, against 7.9's numbers. The expected result is each
  hook's step below a second.
- jiti 2.7.0's handling of an entry (`import.meta.url` and `createRequire` under `tryNative: false`) is not vendored,
  so it is first measured when 8.4 starts a coordinator and a job. A hook that fails to load stops that start.

## Open points

1. Settled: the eight untracked files `hook/entry/<hook>.ts` of the first naming, which my refused `mv` and `rm` left,
   were removed by Adrian, option (a) (`ticket.md` → Decisions 3); `hook/entry/` holds only the eight entries.
2. Settled by Decision 5 and done in the fix round (see What was done): the four texts that said a `/reload` loads a
   new package (`README.md`, `docs/remote.md`, `GROUP_NO_LEAD` of `src/job/group-control.ts`, the `next` line of
   `seat/deploy.ts`) now say to start the coordinator again.
3. One of the two job-argv tests of Deviation 3 can go, if the duplicate job spawn is not wanted.
4. Found in the fix round and left unchanged, since neither Change 4 nor Decision 5 names them:
   - `docs/groups.md:29` says that the start tool "passes every coordinator hook from the release, `hook/group-peer.ts`
     among them". Since this ticket it passes that hook's entry, `hook/entry/group-peer-entry.ts`, which loads
     `hook/group-peer.ts`. The same sentence's "`/reload` a running one after you switch the module on" is still true.
   - `adrian-rebuild/plan.md` → `## Deployment` 0.3 (reserved for the main session) still opens with "Reload every
     coordinator session with `/reload`", before "(from a0.5.0: restart it through the start script, R-050)".
     `seat/deploy.ts`'s `next` line names this step.
   - Checked, and still true: these texts send `/reload` for a module switch, for a migrated project, or for the
     context message. The texts for a migrated project are `hook/wake.ts:1444` and `test/hook/wake.test.ts`: the wake
     hook checks the records at `session_start`, which `/reload` fires. The other texts are
     `src/job/spawning.ts:1320`, the `GROUP_LEAD_HOOK` text of `src/job/group-control.ts`, `docs/setup.md:227`,
     `docs/setup.md:352`, `docs/setup.md:354` and `CONTRIBUTING.md:41`.
- Review round 1 (`review.md`): note 5's two texts were fixed by the main session (`docs/groups.md` names the entry;
  `plan.md` → `## Deployment` 0.3 restarts the coordinators through the start tool); note 1, an orphan comment line in
  `src/runtime/coordinator-session.ts`'s header, is R-086's, which makes the comments resolve.
