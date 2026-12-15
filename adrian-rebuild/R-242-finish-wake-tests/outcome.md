<!-- PL: Wynik R-242 (15.12, szkic implementera): siedem testów wake'ów z `s3-finish-wake` przeszło do
`test/hook/wake.test.ts`, dwa testy `limen spawn` do `test/cli/spawn.test.ts`, każdy z własną rośliną i sesją
koordynatora, a plik s3 zniknął przez `git rm` i z list UNPLACED i NUMBERED. W `hook/wake.test.ts` lokalne `until` i
`settlesWithin` przeszły na `within` z rośliny, a zapis FIFO testu A-089 nie blokuje się już przy martwym czytelniku:
mutacja z zabitym silnikiem kończy test błędem po 63 s, a stary zapis wisi do zabicia procesu. Przebieg 2 (Decyzja 3):
fałszywy Herdr czytany przez `within` dawał błąd JSON przy pliku jeszcze niezapisanym, więc `calls()` i `pids()` w
`test/plant.ts` czytają tylko zakończone linie; test w `test/plant.test.ts` padał przed poprawką. Bramka zielona
(4291/4291), recenzja PASS w rundzie 1 z pięcioma uwagami. Stan: zamknięty 15.12. -->

# R-242 outcome

## What was done

1. **The ratchets** (Change 2, `test/structure.test.ts`, changed first). `test/s3-finish-wake.test.ts` leaves
   `UNPLACED` and `NUMBERED`; the doc comment of `UNPLACED` now says that R-243 to R-245 bring it to zero.
2. **The wake tests** (Change 1, Decision 1). The seven tests `:101`, `:152`, `:196`, `:220`, `:245`, `:295` and `:309`
   of the s3 file stand at the end of `test/hook/wake.test.ts`, after the D-156 test, with their names, assertions
   and comments. Each has a run of its own:
   - `coordinatedPlant(t, script)` makes the test's own plant, removed after the test, and its own coordinator
     session `coord` (the fake engine with the real hook) on the script its steps need: `block` for six tests, and
     `block`, `/limen off`, `block`, `/limen on`, `block` for the muted test (`:220`). It returns once the session
     reached its first `block`, so the hook runs before the test's first job starts, as in the shared session the
     tests used before.
   - `startFakeCoordinator` takes that script (default `block`, as before for its three callers) and returns the
     engine's process, which the `:309` test stops and continues by `SIGSTOP` and `SIGCONT`.
   - The helpers of s3 come along and take the plant as their first argument: `job`, `wakesDelivered` (s3's
     `delivered`) and `wokeOnce`; s3's `wakes` is merged into the file's `wakesOf`, which now also gives each wake's
     position in the session's events. `ROUTE`, `HELD` and `OPEN` stand before their tests.
3. **The spawn tests** (Change 1, Decision 1). `:255` (the record's `origin`) and `:272` (the start queue's order)
   stand in `test/cli/spawn.test.ts`, after the test of a spawn from a shell whose session and pane are not safe to
   route by. Each makes its own plant and needs no coordinator session: neither asserts a wake. They call `spawnJob`
   with `--detached`, as s3's `job` did, and `HELD` and `OPEN` stand before the queue test.
4. **No real waiting in `test/hook/wake.test.ts`** (Change 3, R-083 inventory §4 item 4).
   - The local `until(check, limit)` (a 50 ms poll, 10 s) is gone. Its 47 calls, the one in `sweeps` among them, use
     the file's `waitFor(dir, what, check)`, which already wrapped the plant's `within` for the plant tests; it moved
     up to where `until` stood. Each call names what it waits for, and its watch is the project's folder
     (`Coordinator.root`, a new field), so a file the hook writes reads the check again at once and the 1 s re-read
     catches the rest.
   - `settlesWithin` is gone. The shutdown test reads a flag that the shutdown's `finally` sets through `within`
     with its own 10 s bound, then awaits the shutdown, so a shutdown that settles by an error fails the test with it.
   - The moved tests wait through the plant's `until` under the test's signal, as they did.
   - The A-089 test opens `hold-gate` read and write (`open(…, "r+")`): Linux opens a FIFO so at once, where the old
     write-only open waited for a reader with no bound. The test writes the line, keeps its end open until the runs
     settled (so the line waits in the pipe for a reader that opens late), and closes it in `finally`. A dead reader
     now fails the next `waitFor` within its 60 s bound (Mutation run). The fake engine's own `block` opens its gate
     the same way.
   - The opening is one line: "hook/wake.ts: what the wake hook gives a coordinator's session: its wakes, status
     line, Herdr tab and guards." (112 characters).
5. **The s3 file and its paths** (Changes 2 and 4). `git rm test/s3-finish-wake.test.ts`, the only staged change.
   `src/limit-registry.ts`: the tool cap's `test.file` is `test/hook/wake.test.ts`, with the same title. The comments
   of `test/fake-engine.test.ts:621` and `test/s8-groups.test.ts:125` name `test/hook/wake.test.ts`.

## Proof

Run from the repository root on the working tree. Per D-161 (a), the main session runs the full gate. "Gate env" is
the private `TMPDIR` that `adrian-rebuild/tools/gate-env.mjs` gives the gate (the local git needs no shim).

| Command | Exit | Result |
| --- | --- | --- |
| `node --test --test-name-pattern='^T-29: ' test/structure.test.ts` (after Change 2, before the move; gate env) | 1 | 3 tests, 1 pass, 2 fail (Failing before the change) |
| AC-1: `node --test test/hook/wake.test.ts` (plain environment) | 0 | 68 tests, 68 pass, 68.5 s |
| AC-1 again in the gate env, with `test/registry.test.ts` (T-28's scans of test names) and `test/s8-groups.test.ts` | 0 | 119 tests, 119 pass (68 in `hook/wake`) |
| AC-2: `node --test test/cli/spawn.test.ts test/structure.test.ts test/limit-registry.test.ts test/fake-engine.test.ts` (gate env) | 0 | 300 tests, 300 pass; both T-29 scans pass |
| AC-3: `git ls-files --error-unmatch test/s3-finish-wake.test.ts` | 1 | "did not match any file(s) known to git" |
| AC-4: `git grep -n -e 'async function until(' -e 'function settlesWithin' -e 's3-finish-wake' -- test/hook/wake.test.ts src/limit-registry.ts test/fake-engine.test.ts test/s8-groups.test.ts` | 1 | no line |
| AC-5: `npx tsc --noEmit` | 0 | no output |
| AC-6: `npx biome check --error-on-warnings` over the six files of AC-6 | 0 | 6 files, no fixes |
| The mutation runs (next section) | 1, then 124 | the dead reader fails the new test in 63 s; the old write blocks |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

AC-7 (judgment), evidence: a script read every top-level test of the s3 file at `HEAD` and the test of the same name
in its new file, and listed the lines that differ. All nine are there by name. The differences are the setup line
(`coordinatedPlant` or `plant()`), `p` as the helpers' first argument, `delivered` → `wakesDelivered`, `wakes` →
`wakesOf`, `sessions[0]` → `engine`, the locals `heard` → `received` (`:220`) and `queued` (`:295`), since the file
has a function `heard`, the inlined `spawnJob` calls in `spawn.test.ts`, and the lines of Deviation 1. Every
assertion is unchanged. A scan of the file by §1.3's pattern finds only the A-089 `mkfifo` (class E, written by the
test, its wait under `within`) and `turnsUntil`'s `setImmediate` (class H).

Run time of `test/hook/wake.test.ts`: 34.0 s with 61 tests before, 68.5 s to 71.2 s with 68 after. The seven moved
tests take 31 s (the s3 file took 44.3 s for nine). The 61 tests the file had take 37.4 s in all instead of 33.5 s:
`within` reads an in-memory check again on a file event or each second, the old `until` every 50 ms.

## Failing before the change

The ratchets were changed first, before any test moved:

```
node --test --test-name-pattern='^T-29: ' test/structure.test.ts      (gate env)
exit 1 · tests 3 · pass 1 · fail 2
✖ T-29: every test file sits at its subject, except the listed ones
  + 'test/s3-finish-wake.test.ts'   (actual has it; UNPLACED does not)
✖ T-29: no test file is named s<N>- or u<N>-, except the listed ones
  + 'test/s3-finish-wake.test.ts'   (actual has it; NUMBERED does not)
✔ T-29: a test name holds at most one identifier, except the listed ones
```

The moved tests and the other changed tests of `test/hook/wake.test.ts` pass at `HEAD` by design: they check what
they checked.

## Mutation run: a dead reader of `hold-gate`

`test/hook/wake.test.ts` was copied outside the repository (sha256 `73ccfba0…af6ad`). In the A-089 test, a temporary
block after "a wake sent for each of a, b and c" killed the coordinator's engine, the FIFO's only reader, by
`SIGKILL` (its pid from the `pid` event of `engineEvents`), and waited until it was gone.

1. New code: `timeout 240 node --test --test-name-pattern='^A-089' test/hook/wake.test.ts` (gate env) → exit 1 after
   63.9 s: the engine was killed at 10:31:59, and the test failed after 63.4 s with "every wake of a, b and c
   recorded, and every run settled: not within 60 s". Its cleanup ran.
2. The old write (`await writeFile(join(dir, "hold-gate"), "go\n")`) put back in the same mutated test:
   `timeout 150 node --test --test-isolation=none --test-name-pattern='^A-089' test/hook/wake.test.ts` (gate env).
   The engine was killed at 10:33:11, and the log line after the write never came. At 150 s `timeout` sent
   `SIGTERM`: the runner reported "Interrupted while running" and "Promise resolution is still pending but the event
   loop has already resolved", and the process did not exit, its write-only open held in a thread of the pool. This
   session ended it by `SIGKILL` at about 191 s. Exit 124 after 198 s.

The file was then copied back: sha256 `73ccfba0…af6ad` again, and `cmp` with the copy found no difference.

## Deviations from the ticket

1. **More lines go than the waits the ticket names.** Change 1 removes "a line that waits only to leave the shared
   session idle for the next test" and keeps the rest of each body. These lines also served only the next test of the
   shared plant, which a plant per test no longer has, and their comments say so:
   - `:101`: the release of the second listener and the wait for its exit ("so only the coord session hears the next
     jobs"), and the abandon of the two commits at the end ("The next tests of this plant spawn workers");
   - `:152`: the `t.after` abandon of the candidate and its clause ("since the next tests' workers would take its
     work over");
   - `:196`: the `t.after` that put the earlier limits back ("The later tests of this file run with the earlier
     limits"), and the whole comment line above the wait for the deliveries; the wait itself stays because `wokeOnce`
     reads them (review round 1, note 2).

   Two assertions go with them, both of the cleanup for the next test and of no test's own subject: the abandon
   loop's `assert.equal(abandoned.status, 0, …)` of `:101` and the `t.after` assertion of `:152` (review round 1,
   note 1). Each removed line ran after every wake that its test asserts was recorded.
2. **One line of setup is new**: `coordinatedPlant` waits until the session reaches its first `block`. In s3 the
   shared session had run since the file's start before every test but the first. Without the wait, the `:309` test
   could stop the engine before the hook started, and test a coordinator's start after a finished job instead of a
   sweep.
3. **The bound of the old `until` calls is 60 s, not 10 s.** They use the file's one `waitFor`, whose `WAIT_MS` the
   plant tests already used. The shutdown test keeps its own 10 s bound.
4. **One wait watches another folder.** In the test whose `notify/delivered` is mode 000, `within`'s recursive watch
   would fail with `EACCES` on that folder (a probe confirmed it), so its waits watch the other job's folder, and
   `sweeps` takes that folder as an optional third argument.
5. **One doc comment is corrected.** s3's `job` said that Limen builds the job's label from its first line, "`<name> ·
   worker` (R-067)". Since R-181 the label comes from the ticket's title (T-24), so the comment now says that the
   fake engine skips the line and that it tells a test's jobs apart.
6. **`HELD` and `OPEN` stand in both files**, two constant readings that each file's tests write. `test/plant.ts`,
   which owns `writeStartReading`, is not in the ticket's `## Change`.

## Open points

1. **The same unbounded write in `test/plant.ts`.** `release()` writes the fake engine's `fake-gate` with a
   write-only open, which blocks with no bound if the engine died (N4's class). The fake engine's `block` opens its
   reader end at once, so only a dead engine holds it. The FIFO writes of `test/fake-engine.test.ts:629` and the
   other class E sites have the same shape. Both are for R-246's scan of waiting.
2. **A bound through `spawnSync`'s `timeout`.** `sleptOnce` in `test/hook/wake.test.ts` runs a fake session with
   `spawnSync(…, { timeout: WAIT_MS })`, as `waitJob` does; §1.3's pattern does not see it. R-246's scan decides
   whether it counts.
3. **A temporary folder of the second mutation run** may remain in the gate's private `TMPDIR`: its runner got no
   cleanup after `SIGKILL`. No process of it remains (`pgrep` found none).
4. **For `fails-before.mjs`**: with `test/structure.test.ts`, the two T-29 scans fail at `HEAD`. The moved tests pass
   at `HEAD` by design.

## Measurement

No change of this ticket is unmeasured: every criterion is a command run above, and no metric of `plan.md` →
`## Measurement` concerns test files.

## Run 2: the gate's failure (Decision 3)

The main session's gate failed 1 of 4290 tests: "T-24: in Herdr a coordinator's tab renamed to another name is named
the project's folder with its running tail, which counts as before", with `SyntaxError: Unexpected end of JSON input`
at `JSON.parse` in the fake Herdr's `calls()`. The cause is the one Decision 3 names. The fake Herdr appends each call
to `calls.jsonl` with `appendFileSync`, which creates the file and then writes its line. `within` reads its check
again on every file event, also on the event of the file's creation, so the check read a file with no whole line yet.
`JSON.parse("")` then failed. The old 50 ms poll seldom read the file in that gap.

### Failing before the fix

The test was written first, in `test/plant.test.ts` (the mirror of `test/plant.ts`). It ran before `test/plant.ts`
changed, so its `calls()` and `pids()` were those of `HEAD`:

```
node --test --test-name-pattern="^the fake Herdr's calls and pids" test/plant.test.ts      (gate env)
exit 1 · tests 1 · pass 0 · fail 1
✖ the fake Herdr's calls and pids are the whole lines of their files, none of a line it has not ended
  SyntaxError [Error]: Unexpected end of JSON input
      at JSON.parse (<anonymous>)
      at file:///…/test/plant.ts:1883:35
      at Object.calls (file:///…/test/plant.ts:1882:7)
```

This is the stack of the gate's failure. A probe outside the repository called `pids()` of `HEAD` on the same two
states: `{"made":[0],"written":[4242,42]}`. For an empty file it gives the pid 0, so a wait for "a Herdr call" holds
before the fake wrote any pid. For a line that is not ended it gives the part of the pid that was written.

For `fails-before.mjs`: the tool copies every changed file under `test/` into its copy of `HEAD`, and the fix is in
`test/plant.ts`. With the tool, the new test therefore runs against the fixed reader and passes. The run above is the
evidence that it fails before the fix.

### The fix

- `test/plant.ts`: one reader, `endedLines(path)`, gives the lines of a file that a fake appends to up to the last
  line break. A line with no line break yet, or a file that is created but not written yet, is left for the next read.
  It gives none when the file does not exist (an explicit `existsSync`, as before). The fake Herdr's `calls()` and
  `pids()` read through it. A whole line that is not valid JSON still throws in `JSON.parse`, so no error is swallowed
  (T-01).
- `test/plant.test.ts`: the test above. It writes an empty `calls.jsonl` and `pids`, then one ended line followed by a
  line that is not ended, and asserts `{ calls: [], pids: [] }`, then `[["tab", "get", "tab-1"]]` and `[4242]`.

### Other checks this change put under `within`

Each wait that moved from the old local `until` to `within` was read for files that a fake appends to:

| Check | Reads | Guard |
| --- | --- | --- |
| `renames()` in the T-24 rename test; the rename wait of "once the hook's shutdown has settled, …"; `notifications(herdr)` in the two A-012 tests | the fake Herdr's `calls.jsonl` through `calls()` | `endedLines` (this fix) |
| `herdr.pids().length > 0` in "the hook's shutdown settles within its Herdr calls' bound …" | the fake Herdr's `pids` through `pids()` | `endedLines` (this fix); before it, an empty file gave `[0]` |
| `named() \|\| readFileSync(target, "utf8") !== text` in the test of a wake folder whose log is a link | the test's own file, which only a defect of the hook writes; it parses nothing, and any change is the failure it looks for | none needed |
| every other check | the hook's in-memory notes, status lines, wakes and sends, or `existsSync` | none needed |

The moved tests wait through the plant's `until` on `existsSync` checks only.

### Results

Run from the repository root on the working tree, in the gate env where noted. Per D-161 (a) the full gate is the
main session's.

| Command | Exit | Result |
| --- | --- | --- |
| The new test before the fix (above; gate env) | 1 | 1 test, 1 fail, the gate's `SyntaxError` |
| The new test after the fix (gate env) | 0 | 1 test, 1 pass |
| `node --test test/plant.test.ts test/hook/wake.test.ts test/integrations/herdr.test.ts` (gate env) | 0 | 94 tests, 94 pass (11, 68, 15); 71.0 s |
| `node --test test/cli/abandon.test.ts test/cli/diff.test.ts test/cli/land.test.ts test/cli/open.test.ts test/cli/spawn.test.ts test/cli/sweep.test.ts test/cli/ticket.test.ts test/structure.test.ts test/limit-registry.test.ts test/fake-engine.test.ts` (every other user of `herdrFake`, and AC-2; gate env) | 0 | 563 tests, 563 pass; 523.3 s |
| The five Herdr-reading tests of the table above in `test/hook/wake.test.ts`, 10 runs (`--test-name-pattern`; gate env) | 0 each | 5 pass, 0 fail in each run |
| AC-5: `npx tsc --noEmit` | 0 | no output |
| `npx biome check --error-on-warnings` over the eight changed files under `src/` and `test/` | 0 | 8 files, no fixes |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

### Deviations in this run

1. **`pids()` is fixed with `calls()`.** Decision 3 asks for the guard in every check this change put under `within`
   that reads a file a fake appends to. The R-185 shutdown test's wait reads the fake Herdr's `pids`, so `pids()` reads
   through the same `endedLines`. It is in `herdrFake` beside `calls()`, so `test/plant.ts` changes only in that
   function and the new reader.
2. **The opening of `test/plant.test.ts` is one line now** (T-29 (5)), because this run adds a test to the file and
   D-270 (2) (a) binds every file a part writes. The opening of `test/plant.ts` stays as it is, because Decision 3
   admits that file "for that reader alone".

### Open points of this run

1. **Readers with the same exposure that this change did not put under a wait.** The waits of the plant tests in
   `test/hook/wake.test.ts` (A-089, the run per wake, D-156) were under `within` at `HEAD`. They read
   `fake-events.jsonl` and `fake-view.jsonl` through `engineLines` and the notes extension's `seen.jsonl` through
   `runSteps`, and parse the whole text. An empty file parses to `[]` there, so only a read that meets a line that is
   not ended fails (guessed: not seen in a run). `requests()` (`fetch.jsonl`) and the own Herdr reader
   of `test/cli/spawn.test.ts:2173` have the same shape outside a wait. They can read through `endedLines` in R-246,
   whose scan covers waiting in tests.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-242.fails
test/structure.test.ts` (2026-12-15) → exit 0: "test/structure.test.ts fail at HEAD (exit 1)"; at `0c48c403` 94 tests,
92 pass, 2 fail, the two T-29 scans, since `test/s3-finish-wake.test.ts` still stands there. The moved tests pass at
HEAD by design. Its first gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-242.gate` →
exit 1 (4289 of 4290; the T-24 test, `ticket.md` → Decision 3); after run 2's fix, whose test fails before it as run 2
shows (`fails-before.mjs` copies the fixed `test/plant.ts` too, so it cannot show it), the gate → exit 0 (4291/4291,
tools 872/872).

## Review

Round 1: PASS with five notes (`review.md`): notes 1 and 2, the wording of Deviation 1, fixed by the main session
here; notes 4 and 5 go to R-246's notes in `plan.md` → `## Tickets` (D-092), with this outcome's open points; note 3
unchanged.
