<!-- PL: Wynik R-158 (A-098, D-216) z 4.12. Przyczyna krótkiego biegu: z `--test-force-exit`
każdy test pliku się wykonał, ale proces pliku kończył się przez `process.exit()` z raportami jeszcze w kolejce zapisu
swojego stdout, więc rodzic `node --test` ich nie dostał (kilkadziesiąt biegów z flagą i bez, ze śladem każdego testu
i pomiarem kolejki). Zmiana: flaga znika z `test` i `check` w `package.json`, a `until()` i `release()` z
`test/plant.ts` biorą sygnał testu (`t.signal`) i kończą watch i interwał, gdy test się kończy, także po przekroczeniu
czasu; dwa nowe testy padają przed zmianą. Stan: zamknięty; bramka 2701/2701, `fails-before` exit 0, recenzja PASS;
dwie porażki `WRAPPER_NOT_READY` w biegu `fails-before` idą do osobnego znaleziska (punkt otwarty 6). -->

# R-158 outcome: the test runs report every test, and a wait that never holds ends with its test

## Cause

AC-5, fact 4's question: the second. In every short run, every test of the file ran; the file's process then
exited with part of its reports still queued on its own stdout, so the parent `node --test` never received them. The
file's exit code was 0 and the parent counts only what it parsed, so the run passed with a lower count. The file's
process never stopped before its last tests ran.

The mechanism (Node 26.13.1, read from its embedded sources, `process.binding('natives')`): with the flag, each file's
process gets `--test-force-exit` (`lib/internal/test_runner/runner.js`, `getRunArgs`). When the last test of the file
reports, `finalize()` calls the root test's `run()`, and its `forceExit` branch (`lib/internal/test_runner/test.js`)
waits for each reporter's destination to emit `unpipe`, then calls `process.exit()`. In a file's process the
destination is `process.stdout` (the `v8-serializer` reporter), a pipe to the parent. `unpipe` comes once the reporter
has handed its last chunk to `process.stdout.write()`, not once the pipe has taken the bytes: when the parent reads
more slowly than the file writes, the pipe fills, Node keeps the rest in the stream's write queue, and
`process.exit()` drops that queue. Without the flag, the process ends when its event loop is empty, which a pending
write keeps alive, so every report arrives.

The runs, on the laptop with Node 26.13.1, 2026-12-04, each `node --test --test-reporter=spec [--test-force-exit]
<file>` from the repository root, read by a driver script in the session's scratchpad (outside the repository). Two
files: `adrian-rebuild/tools/test-decision-guard.mjs` (98 tests), and a minimal file whose 98 tests leave a trace each:

```js
import { spawnSync } from "node:child_process";
import { appendFileSync } from "node:fs";
import { test } from "node:test";

for (let i = 1; i <= 98; i++) {
	test(`test ${i} leaves its trace`, () => {
		spawnSync(process.execPath, ["-e", ""]);
		appendFileSync(process.env.MINIMAL_TRACE, `ran\t${i}\n`);
	});
}
```

In the traced runs a preload (`NODE_OPTIONS=--import=<file>`) in the file's process subscribes to Node's
`tracingChannel("node.test")` and appends one line to a trace file at each test's start and end, and at the process's
`exit` event writes `process.stdout.writableLength`: the bytes the reporter wrote that the pipe had not yet taken.

| File | Flag | Traced | Runs | Counts reported (98 each when whole) | Exit codes |
|---|---|---|---|---|---|
| decision guard | yes | no | 9 | 52, 98, 97, 78, 98, 98, 98, 86, 98 | 0 in all |
| decision guard | no | no | 8 | 98 in all | 0 in all |
| minimal | yes | no | 8 | 98, 98, 98, 98, 72, 36, 98, 98; 98 traces of `ran` in every run | 0 in all |
| minimal | no | no | 8 | 98 in all; 98 traces in every run | 0 in all |
| decision guard | yes | starts and ends | 8 | 96, 98, 95, 98, 57, 98, 98, 98; 99 starts and 99 ends traced in every run | 0 in all |
| minimal | yes | starts and ends | 8 | 98, 82, 50, 96, 51, 98, 98, 53; 99 starts, 99 ends and 98 `ran` in every run | 0 in all |
| decision guard | yes | and the queue | 24 | 67 (38,018 bytes queued) and 58 (47,842 bytes); the other 22 runs 98 (0 bytes) | 0 in all |
| minimal | yes | and the queue | 8 | 33 (64,756 bytes), 94 (5,485), 86 (12,973); the other 5 runs 98 (0 bytes); 98 `ran` in every run | 0 in all |
| decision guard | no | and the queue | 4 | 98 in all (0 bytes) | 0 in all |
| minimal | no | and the queue | 4 | 98 in all (0 bytes) | 0 in all |

The 99 starts and ends are the 98 tests and the file's root test. In the two rows traced with starts and ends, the
exit line came from the first process the tests themselves started, which inherited the preload, so its queue value is
not used; the queue rows use a preload that writes the exit line only in the process that traced a test.

So, with the flag: 19 of 65 runs reported fewer than 98 tests (decision guard 9 of 41, minimal 10 of 24 with the
untraced and traced runs together), every one with exit 0. In every traced short run all 98 tests started and ended,
and in every run with the queue measured the count was short exactly when bytes were left in the queue at exit.
Without the flag: 24 of 24 runs reported 98. So the loss comes from the forced exit itself, not from a test or a
helper: a file whose process ends by itself reports every test.

The author's reason for the flag still holds without the change (fact 3): with `HEAD`'s `until()`, the new test's
inner run timed its test out at 500 ms and reported "test timed out after 500ms", but its process stayed open until
the 30 s bound killed it (`## Fails before`).

## Done

1. `package.json`: `--test-force-exit` leaves `test` and `check` (Change 3).
2. `test/plant.ts`: `until(dir, check, signal)` takes the test's `AbortSignal` (`t.signal`) as a required third
   argument. Node aborts a test's signal in the `finally` of the test's run for every test (passed, failed or timed
   out), after its `afterEach` and `after` hooks (`lib/internal/test_runner/test.js`, `run()`), so the wait then closes
   its watch and clears its interval and never settles: no code of a finished test runs on. A wait that settles first
   removes its listener, so a test with many waits adds none to its signal; a signal already aborted throws before any
   handle is made. `release(dir, signal, n)` passes its signal on. `within()` keeps its own bound.
3. The seam is the test's signal, not a hook that `test/plant.ts` registers for every file that imports it (Change 3
   leaves the choice to the implementer):
   - `adrian-rebuild/tools/role-context.mjs` imports a ref's `test/plant.ts` in a plain `node` process (for
     `context-size.mjs`, whose test copies this tree's `test/`). A module-level `afterEach` there bootstraps the test
     runner: `node -e "require('node:test').afterEach(() => {}); console.log('hi')"` prints `hi` and then a test
     summary (`ℹ tests 0` … `ℹ duration_ms`), and the runner installs its own `uncaughtException` and
     `unhandledRejection` handlers in that process.
   - A file-wide hook ends every open wait of the file at the end of each test, not only that test's own.
   - With a required argument, the compiler finds every wait that is not tied to a test.
4. The 21 test files that call `until`, `release` or a helper over them pass `t.signal` at every call (the argument is
   required, so `npx tsc --noEmit` names any call left without it), the helpers
   `ended` (`test/cli/continue.test.ts`, `old-hosted.test.ts`, `old-names.test.ts`), `crashedReview`
   (`test/cli/github.test.ts`), `twoRuns` (`test/cli/spawn.test.ts`), `blocked` and `toolPending`
   (`test/runtime/wrapper.test.ts`) and `delivered` (`test/s3-finish-wake.test.ts`) with a `signal` parameter each, and
   21 tests that had no `t` parameter given one. The one wait outside a test, in the `before` hook of
   `test/s8-groups.test.ts`, takes the signal of a file-level `AbortController` that the file's `after` hook aborts: a
   hook's context is its parent's, here the root test's, whose signal Node never aborts.
5. Change 2 (a), in `test/plant.test.ts`: "A-098: a wait of until whose check never holds ends with its timed-out test,
   so the file's run ends". It writes `never.test.mts` into a temporary folder, whose one test awaits
   `until(<folder>, () => false, t.signal)`, and runs it with `node --test --test-isolation=none --test-reporter=tap
   --test-timeout=500` under a bound of 30 s (`spawnSync`'s `timeout`, `killSignal: "SIGKILL"`), without
   `NODE_TEST_CONTEXT`. It asserts that the run ended within the bound, with exit 1, and named the timed-out test
   (`not ok 1 - a wait that never holds`, "test timed out after 500ms").
6. Change 2 (b), in `test/structure.test.ts`: "A-098: no node --test command among package.json's scripts carries
   --test-force-exit", with a comment that says why.

No `git rm` or `git mv` was used; the index is untouched. New untracked file: this one.

## Proof

The implementer's runs after the change (D-161 (a): the scope's tests, `tsc`, `check.mjs`, Biome; not the gate):

- AC-1: `node --test test/plant.test.ts test/structure.test.ts` → exit 0, 89 tests, 89 pass (8.7 s); the A-098 wait test
  took 857 ms.
- The 22 test files the change touches (the 21 of Done 4 and `test/structure.test.ts`), without the flag, as
  `package.json` runs them: `node --test --test-concurrency=4 --test-timeout=180000 <files>` under `timeout 1500` →
  exit 1 after 300 s, 520 tests, 495 pass, 25 fail. All 25 are tests of `test/cli/github.test.ts` that start
  `limen github poll` or `limen github work`, and each failed with "unsafe owner or permissions on /tmp" and
  `GITHUB_CONFIG` (exit 4): that run used the system's `/tmp` as `TMPDIR`, which the GitHub poller refuses by design,
  and the gate gives the tests a private `TMPDIR` for that reason (`adrian-rebuild/tools/gate-env.mjs`). The refusal
  comes from `src/integrations/github-poller.ts`, which this change does not touch; in that file the change only
  passes the signal through `crashedReview`. The same file once more, under the gate's `TMPDIR` (the mode-700 folder
  `limen-rebuild-gate` in the user's cache folder, which `gateEnv` makes): `TMPDIR=<that folder> node --test
  --test-timeout=180000 test/cli/github.test.ts` → exit 0, 81 tests, 81 pass (71.3 s). So all 520 tests of the 22
  files passed in the gate's environment (439 in the first run, 81 in the second). The first run ended by itself
  with its summary; its slowest test took 18.2 s. No file's process held the run (Change 4, for these files).
- `npx tsc --noEmit` → exit 0, no output (after the last edit).
- AC-4: `npx biome check --error-on-warnings .` → exit 0, "Checked 400 files in 1829ms. No fixes applied.";
  `npx biome check --error-on-warnings adrian-rebuild` → exit 0, "Checked 38 files in 836ms. No fixes applied.";
  `node adrian-rebuild/tools/check.mjs` → exit 0, "… PL summaries: 604 files; ticket folders: 132; changes: 125
  entries; 0 errors" (with this file in place).
- AC-3 (the gate, with the product's whole suite without the flag) and AC-2: the main session's runs.

## Fails before

Both new tests fail before the change, for the expected reasons. The implementer's run with the two tests in place and
`test/plant.ts` and `package.json` still `HEAD`'s (`22c39db`): `node --test --test-reporter=spec
--test-name-pattern='A-098' test/plant.test.ts test/structure.test.ts` → exit 1, 2 tests, 0 pass, 2 fail (30.4 s):

```
✖ A-098: a wait of until whose check never holds ends with its timed-out test, so the file's run ends (30039.872735ms)
  AssertionError [ERR_ASSERTION]: the run was still open after 30000 ms:
  TAP version 13
  # Subtest: a wait that never holds
  not ok 1 - a wait that never holds
    ---
    duration_ms: 503.735199
    failureType: 'testTimeoutFailure'
    error: 'test timed out after 500ms'
  + Error: spawnSync …/bin/node ETIMEDOUT
✖ A-098: no node --test command among package.json's scripts carries --test-force-exit (6.105529ms)
  + [
  +   "node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit 'test/**/*.test.ts'",
  +   "node --test --test-concurrency=4 --test-timeout=180000 --test-force-exit 'test/**/*.test.ts'"
  + ]
  - []
```

At `HEAD`, `until()` ignores the third argument, so the inner test waits as it always did: Node timed it out at
500 ms, and the run stayed open until the bound killed it.

The same test after the change, against `HEAD`'s `test/plant.ts` alone, by a run anyone can repeat: a copy of `HEAD`
from `git archive HEAD` in a new temporary folder, the working tree's `test/plant.test.ts` copied over its own, then
`node --test --test-name-pattern='A-098' test/plant.test.ts` in that copy → exit 1, 1 test, 0 pass, 1 fail (30.1 s):
"the run was still open after 30000 ms", the inner test "test timed out after 500ms", `ETIMEDOUT`. `ps` showed no
process of the run left after it.

AC-2, the main session's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-158.fails`
→ exit 0: the 22 changed test files at `HEAD`, tests 520, pass 517, fail 3. The structure test fails as expected.
The other two are `WRAPPER_NOT_READY` ("detached wrapper did not start (it ended with SIGTERM)"), each failing before
any wait: "an engine that dies by SIGKILL or SIGSEGV with no stop request …" (`test/runtime/wrapper.test.ts:661`, in
`spawnJob`) and "A-051: a group team's continuation after a styleguide change …" (`test/cli/continue.test.ts:336`, in
`startedJob`). This change touches neither the wrapper's start nor `src/`. The tool runs the files at Node's default
concurrency (11 on this 12-core laptop), where the gate runs 4. The main session's gate passed both. They are not run
again for a green result (D-029); Open point 6. That tool copies every new and changed file under `test/` into its copy of `HEAD`,
`test/plant.ts` among them, so in its run the wait test meets the fixed `until()` and passes; the structure test fails
there (`HEAD`'s `package.json`).

## Deviations from the ticket

1. Change 2 (a)'s inner file awaits `until(<folder>, () => false, t.signal)`, not `until(<dir>, () => false)`: the
   seam of Done 3 adds the signal. At `HEAD` the extra argument is ignored, so the test still fails there for the
   reason the ticket names.
2. Change 2 (a) runs the file with `--test-isolation=none` and kills at the bound with SIGKILL, beyond `node --test
   --test-timeout=<short>`. The first form of the test ran the file in a process of its own: at `HEAD` the bound killed
   the runner, and the file's process, its parent gone, kept running with the wait's watch and interval (seen with
   `ps` 40 s later, reparented, and stopped by hand). With the file in the runner's process, a kill at the bound ends
   the whole run, so a run at `HEAD`, by the implementer or by `fails-before.mjs`, leaves no process behind. The
   handle that keeps the process open is the same in both forms.
3. The wait in `test/s8-groups.test.ts`'s `before` hook ends with the file's tests, not with a test (Done 4): a hook
   has no signal of its own that Node aborts.

## Open points

1. Change 4: the product's whole suite without the flag runs only in the main session's gate (D-161 (a)). For the
   files the implementer ran, no process stayed open. A read of `test/` found no other handle that outlives its test:
   the servers of `test/s2-herdr.test.ts`, `test/seat/egress-proxy.test.ts` and `test/seat/ntfy.ts` close in an
   `after` hook, the interval of `test/runtime/wrapper.test.ts` is cleared in a `finally`, and the child process of
   `test/job/steer-delivery.test.ts` is killed in `t.after`. If the gate shows a file that holds the run, the main
   session resumes the implementer (Change 4).
2. `adrian-rebuild/tools/fails-before.mjs` still runs with `--test-force-exit`, so its count at `HEAD` can be short as
   in `## Cause`; D-216 (3)'s `Tools:` change after this commit removes it, and makes the comment of `gate.mjs` on the
   tools' run true.
3. `test/hook/wake.test.ts` and `test/hook/statusline.test.ts` each have a local `until` of their own that polls with a
   limit of its own, so they end by themselves; they are unchanged.
4. Node 26.1 added the test runner's `tracingChannel("node.test")`, through which `until()` could find its test with no
   argument (an `AsyncLocalStorage` bound to the channel's start). Not used: `package.json` declares Node ≥ 24.
5. The implementer's trace runs of `## Cause` left 96 folders `/tmp/r158-cause-*`, about 16 KB each; the sessions may
   not run `rm`, so they stay until `/tmp` is cleaned.
6. The two `WRAPPER_NOT_READY` failures of AC-2's run (`## Fails before`) are a finding by D-029, settled by D-133's
   method under D-186 as D-211 was: 10 runs of each file alone, a finding in `audit.md`, and a fix ticket with a
   reproduction (the next session's, `plan.md` → `## State` → `Next`).
7. The gate's full run: `npm run check` tests 2701, pass 2701 (605.1 s), then the tools' 688 of 688, `gate: exit 0`
   (`node_modules/.rebuild-review/R-158.gate`); no file held the run, so Change 4 found none.

## Unmeasured

None: the change is test code and a script's flags, checked by its tests here; no metric of `plan.md` →
`## Measurement` covers it.
