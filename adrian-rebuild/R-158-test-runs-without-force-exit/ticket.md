<!-- PL: Ticket R-158 (A-098, D-216): `node --test` z `--test-force-exit` potrafi skończyć bieg z częścią testów
niezgłoszoną i kodem 0 (69 z 98 w F7, 53 z 98 w biegu tej sesji), więc bramka może przejść fałszywie. Bez flagi
oczekiwanie `until()` z `test/plant.ts`, które nigdy się nie spełnia, trzyma proces pliku otwarty (powód flagi autora,
F927). Zmiana: flaga znika z `package.json`, a `until()` i każdy helper, który pełny bieg pokaże, zwalnia swoje uchwyty
z końcem testu; przyczyna krótkiego biegu trafia do `outcome.md`. Stan: napisany 4.12 przez `limen-rebuild-77`;
`ready`. -->

# R-158 The test runs report every test: no `--test-force-exit`, and a wait that never holds ends with its test

## Problem

A-098 (critical, `fix`, `audit.md`), evidence quoted: "On 2026-12-04, during D-213's change of the gate, a run of
`adrian-rebuild/tools/test-decision-guard.mjs` with the flag reported 69 of its 98 tests in one of four runs; without
the flag it reported 98 in each of five runs … `limen-rebuild-77` ran `node --test --test-force-exit
adrian-rebuild/tools/test-decision-guard.mjs` eight times on Node 26.13.1 with no other load: seven reported 98, one
reported \"tests 53, pass 53, fail 0\", and every run exited 0." Direction: "drop the flag and make a wait that never
holds end with its test, so a timed-out wait fails by name and the file ends (R-158, D-216)".

D-216, quoted: "the flag leaves `package.json`'s `test` and `check`; `until()` of `test/plant.ts`, and any helper the
full run shows holding a file open, ends its handles when its test ends, so a timed-out wait fails by name and the file
ends; `outcome.md` records why the forced exit cut the count. (3) `fails-before.mjs` drops the flag, and the comment of
`gate.mjs` on the tools' run is made true. This is a `Tools:` change after R-158's commit".

Facts at `c965a68` (gathered by the main session, D-161 (b)):
1. The flag stands in `package.json:23` (`test`) and `:26` (`check`), both `node --test --test-concurrency=4
   --test-timeout=180000 --test-force-exit 'test/**/*.test.ts'`, and in `adrian-rebuild/tools/fails-before.mjs:125`
   (outside this ticket, D-216 (3)). The tools' run of `gate.mjs` has gone without it since D-213.
2. Why the author added it, from F927 (`013809f`, 2026-10-06): "until() in test/plant.ts holds an fs.watch and a
   one-second interval. When a test times out inside it, both stay live, the file's process never exits, and node
   --test waits for it forever. Seen: S7 guard-break runs hung past 20 minutes. A two-test file whose first test
   awaits until(() => false) with --test-timeout=2000: without the flag the run is still alive at 20 s …; with it, 1
   cancelled, 1 pass, exit after 2.2 s."
3. The hang still holds on Node 26.13.1. A two-test file whose first test calls `setInterval(() => {}, 1000)` and
   awaits a promise that never settles, run as `timeout 25 node --test --test-timeout=2000 <file>` without the flag,
   ended at 25 s with exit 124. Its report came only then: the first test "test timed out after 2000ms", the file
   "Promise resolution is still pending but the event loop has already resolved". So `--test-timeout` cancels the test
   but does not end a file's process that a handle keeps open.
4. With the flag, Node 26.13.1 passes `--test-force-exit` to each file's process (`lib/internal/test_runner/runner.js`,
   `getRunArgs`). There the root test, once "all known tests and hooks have finished executing", waits for each
   reporter's destination to unpipe and close and then calls `process.exit()` (`lib/internal/test_runner/test.js`,
   the root's `forceExit` branch). Which happened in the short runs is not shown: did the file's process stop before
   its last tests ran, or did their reports not reach the parent? A run to tell the two apart was not made.
5. `until(dir, check)` (`test/plant.ts:1100-1119`) closes its `watch` and clears its one-second interval only when
   `check()` holds, so a wait that never holds keeps both alive past its test's timeout. `within(dir, check, boundMs)`
   (`:1121-…`) ends its watch and timers with its bound, as its comment says. `until(` has 133 call sites under
   `test/`.
6. `gate.mjs:88-90` says of the tools' run: "The product check's test timeout (package.json), so a hanging test fails
   by name instead of holding the gate." Fact 3 shows that this holds for a test that hangs, but not for a file that a
   handle keeps open. D-213's review, round 3, note 1 said the same ("observed") without a run.
7. `test/structure.test.ts:25-32` already reads `package.json` (its `dependencies`). `test/plant.test.ts` is the test
   file of `test/plant.ts` (T-29).

Rules: z. 31 (a fixed regression suite before and after a change, which a partial run breaks), z. 17, T-28 (4) (a fix
comes with a test that fails before it), T-29 (3) (one mechanism per test).

## Change

1. The cause, as evidence in `outcome.md` → `## Cause`: which of fact 4's two happened. Use several runs (z. 17) with
   and without the flag, of `test-decision-guard.mjs` and of a minimal file whose tests leave a trace each, and record
   the counts. The fix does not depend on the answer; the record keeps the next reader from bringing the flag back.
2. Tests first, each failing at `c965a68`:
   - a. In `test/plant.test.ts`: a wait of `until()` whose check never holds ends with its test, so the file's run
     ends. The test writes a test file into a temporary folder that awaits `until(<dir>, () => false)`. It runs that
     file with `node --test --test-timeout=<short>` without the flag, under a bound of its own. It asserts that the
     run ended within the bound, with exit 1, and named the timed-out test.
   - b. In `test/structure.test.ts`: no `node --test` command among `package.json`'s scripts carries
     `--test-force-exit`. The test's comment says why (A-098).
3. The change.
   - The flag leaves `package.json`'s `test` and `check`.
   - `until()` ends its watch and interval when its test ends, also when the test timed out or failed. Through which
     seam is the implementer's choice: for example a hook that `test/plant.ts` registers for the tests of each file
     that imports it, or the test's `AbortSignal`. No sleep, no retry, no longer timeout.
4. The whole product suite without the flag runs in the main session's gate (protocol step 4); the implementer runs the
   tests of its scope (D-161 (a)). A file whose process stays open after its tests holds that gate. The main session
   stops a gate that runs past twice its usual time, names the file from Node's report of the interrupted run (fact 3),
   and resumes the implementer, which fixes it at its cause in the helper that holds the handle and names it in
   `outcome.md`. A gate that passes with the full count shows no such file.
5. A handle that the ticket cannot release at its cause stops the ticket with `BLOCKED: <the file, the handle, the
   evidence>`, not with the flag back.

## Out of scope

- `adrian-rebuild/tools/fails-before.mjs` and the comment of `gate.mjs`: a `Tools:` change after this commit (D-216
  (3)).
- A wall-clock bound on the gate (D-216, rejected (b)).
- Other one-off failures (A-097 has its own ticket).

## Acceptance

- AC-1: `node --test test/plant.test.ts test/structure.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-158.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-158.gate` → exit 0. The product's
  count, before the gate's tools line, is no lower than the 2699 of D-213's gate plus the tests this ticket adds.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): `outcome.md` → `## Cause` answers fact 4's question with the runs' counts. A timed-out `until()`
  ends with its test. No test gains a sleep, a retry or a longer timeout.

## Migration

None: no format on disk, command or file name changes; `npm test` and `npm run check` keep their names.

## Risk

- Without the flag, a handle that a future test leaves open holds the run until its caller's timeout: 600 s for a
  day session's Bash call, 1800 s at night (D-212). That is a loud failure, not a false pass. The known source,
  `until()`, ends with its test after this change.
- A test that relied on the forced exit to end a child process it started now shows up in Change 4's run. It is fixed
  at its cause.

## Rollback

`git revert $(git log --format=%H --grep='^R-158:' adrian-rebuild --)`.

## Decisions
