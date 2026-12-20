<!-- PL: Wynik R-271 (20.12, przy 86adf9a5, zamknięty): testy hooków kończą sesję hooka przed usunięciem
folderu projektu przez jeden pomocnik `teardown(t, krok)` w `test/environment.ts`, którego kroki biegną od ostatnio
dodanego, każdy także po błędzie wcześniejszego, a test pada z każdym błędem (A-122). Używają go `inTemporaryProject`
i pomocnicy sesji w `test/hook/steering.test.ts`, `test/hook/wake.test.ts` i `test/hook/statusline.test.ts`;
`test/hook/group-peer.test.ts` nie ma takiego testu. Test z Change 2 w `test/test-project.test.ts` pada przed zmianą
(przy commicie startowym brak eksportu, a z rejestracją jak przy nim log `removal` bez `shutdown`). Bramka sesji
głównej zielona (4651/4651), recenzja PASS w rundzie 1 z trzema uwagami bez blokującej. -->

# R-271 outcome

## What was done

1. **One mechanism** (Change 1): `teardown(t, step)` in `test/environment.ts`, the helper module that
   `inTemporaryProject` already lives in. The first call for a test adds one `after` hook to it. That hook runs the
   steps of the test's teardown, the last added first (`toReversed()`). Each step runs also when a step before it threw.
   The errors are collected: one error is thrown as it is, and several are thrown as an `AggregateError` of all of
   them. So a step added later runs while what an earlier step made still stands, and a removal that fails cannot skip
   a shutdown. The steps are kept per test in a `WeakMap`. The parameter is `Pick<TestContext, "after">`, so a test of
   the helper can give a fake. The doc comment gives the reason: Node runs a test's own `after` hooks in the order they
   were added and skips the rest once one throws (the ticket's probe). It also gives the limit: a plain `t.after`
   added after the first step runs after the whole teardown.
2. **The files it covers**:
   - `test/environment.ts`: `inTemporaryProject` adds its step (the working directory back, then `rm` of the folder)
     with `teardown` in place of `t.after`. The step stays one step, so the working directory still comes back
     before the removal (the ticket's Risk). Its doc comment and the file's header name the teardown.
   - `test/hook/steering.test.ts`: `session` adds the hook's `session_shutdown` with `teardown`. It adds the step
     before it fires `session_start`, so a start that fails is also shut down. `jobSession`'s project
     (`inTemporaryProject`) is an earlier step, so the shutdown now runs before the removal of the job's folder. It
     also runs before the environment and the working directory come back (deviation 3).
   - `test/hook/wake.test.ts`: `hookProject` adds the removal of its folder as its first step, and `startCoordinator`
     adds each coordinator's shutdown as a step when the coordinator starts. These take the place of the one
     `t.after` that shut the coordinators down in start order and then removed the folder (deviation 2). Its doc
     comment says the last started stops first, and each shutdown runs also when another failed.
   - `test/hook/statusline.test.ts`: `seat` adds the removal of its seat folder, and `started` adds the footer's
     `dispose`, with `teardown`. The footer, which the session's start sets and which Pi ends with the session, now
     ends before the project and the seat folder go (deviation 2).
3. **Checked, with no change**:
   - `test/hook/group-peer.test.ts`: no test adds a `session_shutdown` cleanup. The group hook registers no
     `session_start` handler (`hook/group-peer.ts`; its only session handler is `session_shutdown` at line 321) and
     starts no watcher or timer that outlives a handler call: the hold's poll (`delay(HOLD_POLL_MS)`, line 230) runs
     inside the awaited `agent_before_settle` handler. The two tests that fire `session_shutdown` do it in their own
     body (`startAndEnd` at line 317, and line 667), before the folder goes. No test here has the order of A-122.
   - `test/hook/wake.test.ts`, the tests on `inTemporaryProject` (lines 94 and 105): `commandHandler` registers a
     `pi.on` that keeps no handler, so no session starts. "in a project whose job folder holds an older state file …"
     fires `session_start`, which returns before `watchJobs` (`projectToWake` gives no root, `hook/wake.ts:543-545`),
     so no watcher or timer starts. The tests that start the fake engine with the wake hook as a child process use
     `testProject`, whose `cleanup` stops the project's processes before its removal. They are not in-process
     sessions and not on `inTemporaryProject`, so they are not in this ticket's scope.
   - `test/hook/communication.test.ts` and `test/hook/handoff.test.ts`: their hooks register no `session_shutdown`
     and start no watcher or timer (`grep` of `watch(`, `setInterval(` and `setTimeout(` in `hook/` finds only
     `hook/wake.ts`, `hook/steering.ts` and `hook/statusline.ts`), so their sessions leave nothing that runs.
4. **The tests** (Change 2), in `test/test-project.test.ts`, written first:
   - "A-122: a shutdown a test adds after making its temporary project runs before the project's removal, also when
     the removal throws". The test writes a test file and runs it with `node --test --test-isolation=none
     --test-reporter=tap` in a child process, bounded at 30 s with `SIGKILL`, as the A-098 test of the same file does.
     The real runner's `after` order is the subject, and the inner test fails by design. In the file, one test makes
     a project with `inTemporaryProject`. It then adds a shutdown with `teardown`, as `session` of
     `test/hook/steering.test.ts` does. The project's `rm` is mocked to fail with A-122's `ENOTEMPTY`
     (`t.mock.method` on `node:fs/promises` and `syncBuiltinESMExports`, as the first steering test mocks
     `child_process`). Each of the two steps appends its name to a file. The test asserts three things: the file
     holds `shutdown\nremoval\n`, the run exits 1, and the output names `ENOTEMPTY`, so the removal's error still
     fails the inner test. `TMPDIR` points at the test's own folder, so the project that the failed removal leaves
     goes with that folder.
   - "teardown runs a test's steps last added first, each also when another threw, and fails with every error"
     (deviation 1). It runs in-process on a fake `after`. Three steps run as shutdown, environment and removal, with
     one `after` hook, and the hook rejects with an `AggregateError` of the shutdown's and the removal's errors.
   Neither test sleeps or retries (T-31). The bound is a kill at 30 s, not a wait.

## Proof

From the repository root (D-161 (a): the full gate and `fails-before.mjs` are the main session's):

- AC-1 `node --test test/hook/steering.test.ts test/hook/wake.test.ts test/hook/group-peer.test.ts` → exit 0; tests 129,
  pass 129, fail 0.
- AC-2 `node --test test/test-project.test.ts` → exit 0; tests 18, pass 18, fail 0.
- AC-3 `npx tsc --noEmit` → exit 0.
- AC-4 `npx biome check --error-on-warnings test` → exit 0 ("Checked 224 files").
- The other file this ticket changes: `node --test test/hook/statusline.test.ts` → exit 0; tests 9, pass 9, fail 0.
- The other users of `inTemporaryProject`: `node --test test/hook/handoff.test.ts test/hook/communication.test.ts
  test/project/owner-view.test.ts test/runtime/pi-api.test.ts` → exit 0; tests 198, pass 198, fail 0.
- The scans over test names and comments (T-29, T-30): `node --test test/structure.test.ts` → exit 0; tests 138, pass
  138, fail 0.
- The ticket's measurement repeated after the change (z. 17; a measurement, not a rerun for a green result): the
  steering file 40 runs, four at a time, each bounded by `timeout 120` (`seq 1 40 | xargs -P 4 …
  timeout 120 node --test test/hook/steering.test.ts`) → 40 exits 0, each with tests 28, pass 28, fail 0, no
  `ENOTEMPTY` in any output, and no run at the bound; 21 s in all. Before the change, the same measurement had one
  failure with `ENOTEMPTY` and one process open until its bound (A-122).
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

## The test that failed before the change

Both runs were made in the tree, with the two tests of Change 2 in `test/test-project.test.ts` as they are now (D-276 (4):
`fails-before.mjs` copies every changed test over HEAD, `test/environment.ts` included, so it cannot show a failure of
a test of a test helper).

1. With `test/environment.ts` as at the start commit `86adf9a5`:
   `node --test --test-name-pattern='teardown|A-122' test/test-project.test.ts` → exit 1:

   ```text
   file:///…/test/test-project.test.ts:26
   import { teardown } from "./environment.ts";
            ^^^^^^^^
   SyntaxError: The requested module './environment.ts' does not provide an export named 'teardown'
   ✖ test/test-project.test.ts (362.048921ms)
   ℹ tests 1
   ℹ pass 0
   ℹ fail 1
   ```

2. For the reason of A-122: the same command with `inTemporaryProject` as at the start commit and `teardown` added
   to `test/environment.ts` as the start commit's registration, one plain `t.after` per step (the way `session` added
   its shutdown) → exit 1; tests 2, pass 0, fail 2:

   ```text
   ✖ A-122: a shutdown a test adds after making its temporary project runs before the project's removal, also when the removal throws (77.030165ms)
     AssertionError [ERR_ASSERTION]: TAP version 13
     not ok 1 - a hook session over a project whose removal fails
       failureType: 'hookFailed'
       error: 'ENOTEMPTY: directory not empty, rmdir'
       code: 'ENOTEMPTY'
     + actual - expected
       [
     +   'removal\n',
     -   'shutdown\nremoval\n',
         1,
         true
       ]
   ✖ teardown runs a test's steps last added first, each also when another threw, and fails with every error (0.587435ms)
     AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
     actual: { hooks: 3, ran: [ 'removal' ], errors: [ 'Error: removal failed' ] },
     expected: { hooks: 1, ran: [ 'shutdown', 'environment', 'removal' ], errors: [ 'Error: shutdown failed', 'Error: removal failed' ] },
   ```

   The first is A-122's order: the removal ran first and, when it threw, the shutdown never ran. After the change the
   same command → exit 0; tests 2, pass 2, fail 0.

## Fails before

The main session's run (protocol step 4, D-146 (7)): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-271.fails` → exit 1 at `86adf9a5`: the four changed test files pass at HEAD. The tool
copies every new and changed file of `test/` over HEAD, `test/environment.ts` with `teardown` included, so for this
change of tests only no test fails in the copy; the proof that the order's test fails before the change is the
implementer's in-tree run above (D-276 (4)), as for R-270. The main session's gate at the change:
`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-271.gate` → exit 0, tests 4651, pass 4651;
tools 874, pass 874.

## Deviations from the ticket

1. **A second test of the helper, for its errors.** Change 2 names one test. That test shows the order and a removal
   that throws, but not two steps that both throw, where `teardown` must report both errors. That case is real: when
   a shutdown fails, the session can still write, and the removal then fails with `ENOTEMPTY`. The test is in-process
   on a fake `after`, since the inner run of the first test already covers the real runner.
2. **Two helpers beyond the named file.** In `test/hook/wake.test.ts`, the order of `hookProject` was already right
   (A-118). But its one `after` hook stopped at the first shutdown that threw, which left the next coordinators'
   watchers running and the folder in place. That is Change 1's "also when an earlier cleanup step throws", so
   `hookProject` now uses `teardown`, which also reverses the order of the shutdowns (last started first; the
   instances are separate, and the one test with two coordinators shuts down the first in its body).
   `test/hook/statusline.test.ts` is not named in the ticket. It is a test of `test/hook/` that starts a session over
   `inTemporaryProject`, and the footer's `dispose` was added after the folder's removal, which is A-122's order, so
   Change 1 covers it. Its timers are mocked (`t.mock.timers`), so no write raced there; the change is two lines.
3. **When the steering shutdown runs.** Before, it ran last: after the removal and after the environment and the
   working directory came back. Now it runs first, with the job's environment still set and its folder in place, as
   in Pi. So a `keepFailures` at shutdown writes into a record that exists. The 28 steering tests pass, 40 runs out of
   40. The step is added before `session_start`, so a start that fails is also shut down; the ticket does not ask
   for that.

## Open points

- No change here needs a measurement on the seat (no `## Measurement` ID): it changes tests only.
- `teardown` covers only the steps given to it. An `after` hook a test adds after its first step still runs after the
  whole teardown. The doc comment says so. A test that adds a session cleanup with a plain `t.after` after
  `inTemporaryProject` would have A-122's order again. No test of `test/hook/` does so after this change.
- The filter of `NODE_TEST_CONTEXT` for an inner `node --test` is now written in three places (`test/references.test.ts`,
  and twice in `test/test-project.test.ts`). It is left as the file's two earlier copies have it, not moved into a
  helper in this ticket.
- Review note 1: the tests of `teardown` (`test/environment.ts`) are in `test/test-project.test.ts`, which `ticket.md`
  → Change 2 named as R-270 placed its helper's tests there, while T-29 (1) names a test file after its subject; a
  `test/environment.test.ts` for them is work after a1.0.0 (D-285 (8)).
- Review note 2: a step given to `teardown` once the test's `after` hook has started (a step that adds a step, or one
  added after the test ended) is not run, since the hook walks a reversed copy of the steps; no test does either.
