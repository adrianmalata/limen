<!-- PL: Specyfikacja zmiany narzędzi według D-216 (3), po commicie R-158: `fails-before.mjs` uruchamia testy bez
`--test-force-exit`, bo wymuszone wyjście gubi raporty z kolejki stdout pliku (przyczyna z outcome.md R-158), a komentarz
`gate.mjs` o biegu narzędzi przestaje twierdzić, że limit czasu testu kończy plik, którego uchwyt zostaje otwarty (fakt 3
R-158). Kształt ticket.md dla recenzji rebuild-reviewer (forma D-105), bez numeru R-NNN. Stan: zamknięty 4.12
przez `limen-rebuild-78`: recenzja PASS w rundzie 1 (review.md), wynik w outcome.md. -->

# `fails-before.mjs` runs without `--test-force-exit`, and `gate.mjs` says what the test timeout does

## Problem

D-216 (3): `fails-before.mjs` still runs the changed tests at `HEAD` with `--test-force-exit`, which R-158 found to drop
a file's reports still queued on its stdout (`adrian-rebuild/R-158-test-runs-without-force-exit/outcome.md` → Cause:
19 of 65 runs short with the flag, each with exit 0; 0 of 24 without). A run of `fails-before.mjs` at `HEAD` can so
count fewer tests than it ran, and a lost report of a passing test hides nothing from its verdict today, but its `--out`
file, which the protocol reads for the names of the tests that fail at `HEAD` (D-146 (7)), can lack some. And the comment
of `gate.mjs` on the tools' run says a test timeout makes a hanging test fail "instead of holding the gate", which R-158's
fact 3 refutes: the timed-out test is reported by name, but a handle it leaves open keeps its file's process, and so the
run, open (R-158 → `## Fails before`: the inner run timed out at 500 ms and stayed open until its 30 s bound killed it).

Facts at `c3b6d58`:
1. `fails-before.mjs` spawns `node --test --test-timeout=180000 --test-force-exit <tests>` in its copy of `HEAD`
   (`adrian-rebuild/tools/fails-before.mjs`, the `testRun` arrow, `git grep -n force-exit --
   adrian-rebuild/tools/fails-before.mjs` → line 125).
2. `gate.mjs`'s tools' run: `spawnSync(process.execPath, ["--test", "--test-timeout=180000", ...tests], …)` with the
   comment "The product check's test timeout (package.json), so a hanging test fails by name instead of holding the
   gate." and a second sentence on the flag left out (`adrian-rebuild/tools/gate.mjs`, the three comment lines above
   that call).
3. `package.json`'s `test` and `check` no longer carry the flag (R-158, `test/structure.test.ts`'s A-098 test), and
   `until()` of `test/plant.ts` ends its handles with its test's signal, so the product's tests no longer rely on a
   forced exit; `fails-before.mjs` copies the working tree's new and changed files under `test/` into its copy of `HEAD`,
   `test/plant.ts` among them when it changed.
4. With the flag, Node calls `process.exit()` once a file's last test has reported and its reporter's destination has
   emitted `unpipe` (R-158 → Cause), so code a test leaves to run after it (a timer) never runs; without the flag the
   file's process ends when its event loop is empty, so it does run.

Rules: z. 2 and z. 14 (a tool's result decided by what it ran, not by a cut stream), z. 31 (a check that sees every
test), D-216 (3), D-105's form (a `Tools:` change, its test first, a review).

## Change

1. Test first, in `adrian-rebuild/tools/test-fails-before.mjs`: "D-216 (3): a changed test file's process ends by
   itself, not by a forced exit, so its reports all reach the run". Its file fails at `HEAD` on purpose and, in its
   test, starts a timer of 1000 ms that writes a probe file. The test asserts the tool's exit 0 and that the probe
   exists after the tool ends. At `c3b6d58` the forced exit ends the file's process before the timer fires, so the
   probe is missing (fact 4). The Polish summary names the test.
2. `adrian-rebuild/tools/fails-before.mjs`: `--test-force-exit` leaves `testRun`'s arguments, with a comment naming
   A-098 and R-158's cause; the Polish summary says so.
3. `adrian-rebuild/tools/gate.mjs`: the comment on the tools' run says what is true: the test timeout fails a hanging
   test by name; a handle it leaves open still holds its file's process, and so the gate, which is why the tests end
   their own handles (`until()` with its test's signal, R-158); no `--test-force-exit`, for A-098's reason. No code
   change.
4. By the main session: `plan.md` → `## State`.

## Out of scope

- A time bound on `fails-before.mjs`'s run or on the gate's tools' run: D-216 rejected a bound in place of dropping the
  flag, since a held run is loud (the session's Bash timeout, or a background task that does not end) while the forced
  exit's loss is silent. A test of `HEAD` that holds its file open (code without the fix that never closes a handle)
  holds `fails-before.mjs` the same way; the session sees it, and the test's own handle is the defect to fix.
- The ad hoc `node --test --test-force-exit` commands quoted in earlier tickets' `outcome.md` files: records of runs
  made then, not instructions.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-fails-before.mjs` → exit 0.
- AC-2: the test of Change 1 fails against `c3b6d58`'s `fails-before.mjs`: with the new test in place and
  `fails-before.mjs` still `HEAD`'s, `node --test --test-name-pattern='D-216' adrian-rebuild/tools/test-fails-before.mjs`
  → exit 1, the probe missing.
- AC-3: `git grep -n -e '--test-force-exit"' -- adrian-rebuild/tools/fails-before.mjs` → exit 1 (exit 0 at `c3b6d58`).
- AC-4: `node --test --test-timeout=180000 adrian-rebuild/tools/test-*.mjs` → exit 0 (the gate's tools' run; the
  product's files are unchanged, so `npm run check` is not part of this change's proof).
- AC-5: `npx biome check --error-on-warnings adrian-rebuild/tools` → exit 0; `node adrian-rebuild/tools/check.mjs` →
  exit 0.

## Migration

None: no file on disk changes its form; the next `fails-before.mjs` run takes the new arguments.

## Risk

- A changed test file whose test at `HEAD` leaves a handle open now holds `fails-before.mjs` until the handle ends (the
  Out of scope's first point); before, the forced exit ended it. Loud, never a silent pass.
- The new test waits 1000 ms in its file's process (one second more for the tools' run).

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

1. 2026-12-04, settled by the session under D-183 and D-186 (`limen-rebuild-78`): the test of Change 1 shows the
   forced exit by its effect (a timer that runs only when the process ends by itself), not by the spawn's arguments as
   text, so it checks the behaviour R-158 tied the full count to. Rejected: a text test of the arguments (passes for any
   other way to force an exit, such as a `process.exit` added later), and a count test (the loss is timing-bound: 19 of
   65 runs, so a test that counts reports would pass at `HEAD` most of the time).
2. 2026-12-04, settled by the session under D-183 and D-186: `gate.mjs` changes its comment only (fact 2 is a false
   sentence, not a wrong behaviour); a bound on the tools' run is D-216's rejected (b).
