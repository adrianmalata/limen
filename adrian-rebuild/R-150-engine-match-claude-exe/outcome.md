<!-- PL: Wynik R-150 (3.12, przy `20d9a4d`; recenzja PASS w rundzie 1, bramka 2586/2586): dopasowanie silnika w raporcie obcej pracy
(`engineOf`, `src/runtime/foreign-work.ts`) przyjmuje też program `claude.exe`, natywny Claude Code, który bridge
uruchamia od R-141 z `bin/` pakietu silnika, więc taki proces poza scope'em joba i koordynatora trafia do raportu.
Według Decyzji 1 przypadek kroku 5.19 w `test-seat-check.mjs` używa teraz `bin/claude-native`, nowy test przepuszcza
`claude.exe`, `docs/commands.md` wymienia tę formę, a `treeProcess` ze stałymi przeszedł do `test/plant.ts`. Nowe testy
padały przed zmianą (`fails-before.mjs` sesji głównej, exit 0); testy zakresu, `tsc`, Biome, `check.mjs` i pełna
bramka przechodzą. -->

# R-150 outcome

## Done

1. Change 1: the engine match in `src/runtime/foreign-work.ts`.
   - `ENGINE_PROGRAMS` gets `["claude.exe", "claude"]`, so `engineOf` gives `"claude"` for a program named
     `claude.exe` at any path.
   - The comment of `ENGINE_PROGRAMS` names the native program. The comment of `engineOf` names its form: the bridge
     runs it from the `bin/` folder of the engine's `@anthropic-ai/claude-code` since R-141 (D-207 (2)).
   - Nothing else changes. `gatherForeignWork` lists such a process when its cgroup is neither a job's scope nor a live
     coordinator's scope, as it does for `pi` and `claude`.
2. Change 2: tests first, in `test/runtime/foreign-work.test.ts`.
   - "Claude Code's native program claude.exe, as the engine's install names it, is Claude Code": `engineOf` of
     `["/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe", "--output-format", "stream-json"]`
     is `"claude"`.
   - "the report lists a claude.exe in no job's or coordinator's scope and leaves out one in a job's scope":
     - `gatherForeignWork([], …)` runs in-process on a process tree written into `LIMEN_PROC_ROOT`.
     - Pid 201 runs that argv in a job's scope (`fakeCgroup(jobScope(…))`). Pid 202 runs it in a login session's
       scope (`SESSION`).
     - The test asserts that `report.engines` holds only pid 202, with engine, start and command.
     - The tests' systemd (`fakeSystemd`), crontab and atq (`writeScheduleFakes`) come first on PATH, set with
       `withEnvironment`, so no reading reaches the machine's own.
   - The file's opening line also names the engine processes the report lists.
3. Change 3: `adrian-rebuild/tools/test-seat-check.mjs` (Decision 1).
   - The 5.19 case of a form the match does not take now runs `UNMATCHED_CLAUDE`, which is
     `join(ENGINE.claudeCode, "bin", "claude-native")`. `runsClaudeCode` still takes it by the package path, and
     `engineOf` does not. The case is still case 179 and still fails only "5.19 every Claude Code process of a scope
     has a form the engine match takes".
   - New test "5.19: a claude.exe of Claude Code's package in a job's scope passes the engine match":
     - The passing seat's job process 5102 runs `NATIVE_CLAUDE` (`bin/claude.exe`).
     - The job agent folder's bridge settings name that same program.
     - The block passes with no FAIL line, and its output holds the PASS line of the check.
   - `claudeRunsAs(fx, program)` sets the bridge settings and process 5102's command line, for both tests.
   - `ENGINE_MATCH_CHECK` holds the check's name, which the file used to repeat as a literal.
   - The Polish summary names the new case form and the new test.
4. Change 4: `docs/commands.md` → Foreign work.
   - The engine forms read "a program named `pi`, `claude` or `claude.exe` (Claude Code's native program, as the
     engine's install runs it from `@anthropic-ai/claude-code/bin/`)".
5. Change 5: `test/plant.ts` (Decision 1, T-25 (2)).
   - `treeProcess(tree, pid, argv, cgroup)`, `BOOT_SECONDS`, `BORN`, `STARTED_AT` and `SESSION` moved there from
     `test/cli/sweep.test.ts`, and the plant's opening comment names the writer.
   - The stat's process name comes from argv[0]'s base name, as before.
   - The writer takes the tree's folder instead of a plant, because the in-process test has no plant.
     `test/cli/sweep.test.ts` passes `plantTree(p)`, which is the plant's `LIMEN_PROC_ROOT`.
   - `test/runtime/foreign-work.test.ts` imports the writer and the constants. Its own copy is gone.

## Proof

Each command was run from the repository root on the final tree, except where a row says otherwise.

| Command | Exit | Tests |
|---|---|---|
| AC-1 `node --test test/runtime/foreign-work.test.ts` | 0 | 23 / 23 |
| AC-5 `git grep -n -e '"claude.exe"' -- src/runtime/foreign-work.ts` | 0 | line 117 |
| AC-6 `node --test adrian-rebuild/tools/test-seat-check.mjs` | 0 | 281 / 281 |
| AC-7 `node --test --test-timeout=180000 --test-force-exit test/cli/sweep.test.ts` | 0 | 58 / 58, 0 skipped |
| AC-8 `git grep -n -e 'claude.exe' -- docs/commands.md` | 0 | line 342 |
| `node --test test/references.test.ts test/structure.test.ts` | 0 | 86 / 86 |
| `npx tsc --noEmit` | 0 | — |
| AC-4 `npx biome check --error-on-warnings .` | 0 | 394 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 38 files |
| AC-4 `node adrian-rebuild/tools/check.mjs` | 0 | 0 errors |

AC-7's run started after the move of `treeProcess`. Two edits came after it, and neither changes code: the reworded
comment of `engineOf` and the opening line of `test/runtime/foreign-work.test.ts`. AC-1, `tsc` and Biome ran again
after them.

The main session's runs (D-161 (a)), on the final tree:

| Command | Exit | Tests |
|---|---|---|
| AC-2 `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-150.fails` | 0 | 81 at `HEAD`, 79 pass, 2 fail |
| AC-3 `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-150.gate` | 0 | 2586 / 2586 (549.2 s) |

## Fails before

The main session's run (AC-2, review round 1's note 1): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-150.fails` → exit 0. It put the changed test files (`test/cli/sweep.test.ts`,
`test/runtime/foreign-work.test.ts`, with `test/plant.ts`) onto `HEAD` `20d9a4d`, which holds the same
`src/runtime/foreign-work.ts` as `7b7496a`, and ran them: tests 81, pass 79, fail 2, the two new tests of
`test/runtime/foreign-work.test.ts` (`:86` and `:92`, the output below); every test of `test/cli/sweep.test.ts` passed,
since it changed only by the move. It ends `fails-before: test/cli/sweep.test.ts, test/runtime/foreign-work.test.ts
fail at HEAD (exit 1)` and `fails-before: exit 0`.

The implementer's runs before it, with the source unchanged:

1. Before the move of `treeProcess`, the file held its own copy:
   - `node --test test/runtime/foreign-work.test.ts` → exit 1: tests 23, pass 21, fail 2.
2. After the move: `node adrian-rebuild/tools/fails-before.mjs --out <scratch file> test/plant.ts
   test/runtime/foreign-work.test.ts` → exit 0.
   - It copies both files onto HEAD and runs the test file: tests 23, pass 21, fail 2.
   - It ends `fails-before: test/runtime/foreign-work.test.ts fail at HEAD (exit 1)`.

```
✖ Claude Code's native program claude.exe, as the engine's install names it, is Claude Code
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
  + undefined
  - 'claude'
✖ the report lists a claude.exe in no job's or coordinator's scope and leaves out one in a job's scope
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + []
  - [
  -   {
  -     born: '12345',
  -     command: '/opt/limen-engine/node_modules/@anthropic-ai/claude-code/bin/claude.exe --output-format stream-json',
  -     engine: 'claude',
  -     pid: 202,
  -     startedAt: '2025-12-02T08:02:03.450Z'
  -   }
  - ]
```

The tool tests also show the effect. With the source change and the unchanged `test-seat-check.mjs`,
`node --test adrian-rebuild/tools/test-seat-check.mjs` gave exit 1: tests 280, pass 279, fail 1. Case 179 expected a
FAIL for `bin/claude.exe` and got exit 0 (`0 !== 1`, `test-seat-check.mjs:2485`). That run led to Decision 1.

## Deviations from the ticket

- `ENGINE_MATCH_CHECK` and `claudeRunsAs` in `test-seat-check.mjs` are not named in `## Change` 3. They let the
  failing case and the new passing test share their setup and the check's name, in the same file.
- `test/plant.ts`'s `treeProcess` takes the process tree's folder, not a plant. In `test/cli/sweep.test.ts`, the local
  `plantTree(p)` gives that folder.

## Unmeasured

Only M-10, the gate's run time, touches this change. The seat shows it after a0.5.3's deployment, in block `coordinator`'s step
5.19: "every Claude Code process of a scope has a form the engine match takes" passes for the engine's
`bin/claude.exe`.

## Open points

1. The new constants in `test/plant.ts` are named `BORN` and `SESSION`, as they were in `test/cli/sweep.test.ts`.
   `src/lock.ts` also exports a `BORN`, with another meaning. No file imports both, but a reader of the plant may
   confuse the two.
2. Review round 1's note 2: the in-process report test asserts only `report.engines`, so a fake systemd, crontab or
   atq that did not take effect would fail no assertion (it would show in the report's `failures`). The mechanism under
   test is the match and the scope filter; an assertion on `failures` is for the next ticket that changes this file.
