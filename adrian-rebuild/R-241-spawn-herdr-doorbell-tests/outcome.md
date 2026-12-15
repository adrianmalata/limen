<!-- PL: Wynik R-241 (15.12, szkic implementera): scenariusze `s1-spawn`, `s2-herdr` i `s10-doorbell` przeszły do
plików swoich poleceń (`test/cli/spawn.test.ts`, nowe `test/cli/open.test.ts` i `test/cli/diff.test.ts`,
`test/cli/github.test.ts`), każdy z 27 testów z nazwą i treścią bajt w bajt (poza `S10: `), a trzy pliki numerowane
zniknęły z list UNPLACED i NUMBERED. Jeden fałszywy Herdr z `test/plant.ts` obsługuje testy z `s2` dzięki zachowaniom
przeniesionym z `herdrSource`, a test QUALITY_ROLE_TASK dzieli się na dwa, po jednym na wejście. Bramka zielona
(4290/4290), recenzja PASS w rundzie 1 z sześcioma uwagami. Stan: zamknięty 15.12. -->

# R-241 outcome

## What was done

1. **The ratchets** (Change 5, `test/structure.test.ts`, changed first). `test/s1-spawn.test.ts`,
   `test/s2-herdr.test.ts` and `test/s10-doorbell.test.ts` leave `UNPLACED` and `NUMBERED`. The examples in the scans'
   own tests stay. `UNPLACED` keeps 15 files and `NUMBERED` keeps four. The doc comment of `UNPLACED` now says that
   R-242 to R-245 bring the list to zero.
2. **One fake Herdr** (Change 2, `test/plant.ts`). `herdrFake` did not give what the moved tests of `s2` read: its
   `workspace list`, `workspace create` and `tab create` answered `{}`, so Limen opened no tab. These behaviours of
   `herdrSource` moved into `HERDR_FAKE`:
   - `workspace list` lists the role spaces of the state file (none at first), and `workspace create` adds `w<N>`;
   - `tab create` opens the tab `t<N>` with its pane `p<N>` and records its label and folder;
   - `status --json` names the socket `h.sock` beside the fake. The moved spawn test serves that socket and asserts that
     no prompt reaches it, as before;
   - a call writes the state file whole, through a rename, since a job's start and the closer of another job's tab can
     call the fake at the same time.

   The fake's other answers stay. Each behaviour of `herdrSource` that did not move is one that no moved test reads:
   - `--version`: no code in `src/` asks Herdr for its version;
   - `agent prompt` answered `agent_prompt_stalled`, and `herdrFake` answers it with success. The moved test reads the
     calls of `agent prompt` from `calls.jsonl`, whatever the answer;
   - `tab list` and `tab rename`: no flow of a moved test calls them;
   - `tab get` answered a tab it does not know. Every tab that a moved test reads was made by `tab create`.

   The type `HerdrFake` is now exported, so that the test files can declare their shared fake. The other users of
   `herdrFake` pass: `test/cli/abandon.test.ts`, `land.test.ts`, `sweep.test.ts`, `ticket.test.ts`,
   `test/hook/wake.test.ts` and `test/integrations/herdr.test.ts` (Proof).
3. **The moves** (Changes 1 to 4 and 7). Each test keeps its name and its body, except the `S10: ` prefix, which
   Change 3 removes. Each helper keeps its body too.
   - `s1` → the end of `test/cli/spawn.test.ts`: all 19 tests, the `:662` workspace test included, with their helpers
     and comments, from `json` on.
   - `s2` → three files:
     - `:100` and `:130` → `test/cli/spawn.test.ts`, after the tests of `s1`;
     - `:162`, `:179` and `:217` → the new `test/cli/open.test.ts`;
     - `:188` and `:204` → the new `test/cli/diff.test.ts`.

     The two new files each have their own copy of `handJob` and `quiet`.
   - `s10` → the end of `test/cli/github.test.ts`, with its helpers. Its `REPO`, `APP` and `SHA` were already constants
     of that file, with the same values, so they do not come again. The test's name loses `S10: `.
   - Each file that takes tests of `s1` or `s2` has one shared plant for them, set up before its first test (`let p`,
     `before`, `after`), with the plant's fake Herdr in the plant's parent folder and the environment of a
     coordinator pane. In `test/cli/spawn.test.ts`, the setup also serves the socket, and its comment says which tests
     use the plant and why the two Herdr tests come last. The doorbell test makes its own plant, as before.
   - `git rm` of `test/s1-spawn.test.ts`, `test/s2-herdr.test.ts` and `test/s10-doorbell.test.ts`. The two new files
     are not staged.
4. **The split** (Change 6). "QUALITY_ROLE_TASK: a quality spawn with task words or --task-file exits 2, …" is now two
   tests:
   - "QUALITY_ROLE_TASK: a quality spawn with task words exits 2, names limen spawn quality in next, and leaves the
     snapshot identical";
   - "QUALITY_ROLE_TASK: a quality spawn with --task-file exits 2, names limen spawn quality in next, and leaves the
     snapshot identical".

   Each test has its own plant, its own snapshots before and after, and the same expected values as before. The
   shared reason text is now the constant `QUALITY_TASK_WHY`, and the R-079 comment stands above the first test.
5. **Opening lines** (Change 7, T-29 (5)). Each of the four files opens with one comment line of at most 120
   characters on what it tests:
   - `test/cli/spawn.test.ts`: 24 lines before;
   - `test/cli/github.test.ts`: 6 lines before;
   - `test/cli/open.test.ts` and `test/cli/diff.test.ts`: new files.

## Proof

These commands ran from the repository root on the working tree. Per D-161 (a), the main session runs the full gate.
"Gate env" means the gate's environment from `adrian-rebuild/tools/gate-env.mjs`, with a private `TMPDIR`
(Deviation 5).

| Command | Exit | Result |
| --- | --- | --- |
| `node --test --test-name-pattern='T-29' test/structure.test.ts` (after Change 5, before the moves) | 1 | 3 tests, 1 pass, 2 fail (Failing before the change) |
| The same command after the moves (gate env) | 0 | 3 tests, 3 pass |
| AC-1: `node --test test/cli/spawn.test.ts test/cli/open.test.ts test/cli/diff.test.ts` (gate env) | 0 | 157 tests, 157 pass (152 in `spawn`, 3 in `open`, 2 in `diff`) |
| `node --test test/cli/spawn.test.ts` (plain environment) | 0 | 152 tests, 152 pass |
| `node --test test/cli/open.test.ts test/cli/diff.test.ts` (plain environment) | 0 | 5 tests, 5 pass |
| AC-2: `node --test test/cli/github.test.ts test/structure.test.ts test/plant.test.ts` (gate env) | 0 | 186 tests, 186 pass |
| `node --test test/structure.test.ts` (gate env, after the doc comment of `UNPLACED` changed) | 0 | 94 tests, 94 pass |
| AC-3: `git ls-files --error-unmatch test/s1-spawn.test.ts test/s2-herdr.test.ts test/s10-doorbell.test.ts` | 1 | "did not match any file(s) known to git", for each |
| AC-4: `npx tsc --noEmit` | 0 | no output |
| AC-5: `npx biome check --error-on-warnings` over the six files of AC-5 | 0 | 6 files, no fixes |
| The other users of `herdrFake`: `node --test test/hook/wake.test.ts test/integrations/herdr.test.ts test/registry.test.ts` (gate env; `registry` holds T-28's scans of test names) | 0 | 112 tests, 112 pass |
| The other users of `herdrFake`: their four tests in `test/cli/abandon.test.ts`, `land.test.ts`, `sweep.test.ts` and `ticket.test.ts`, by `--test-name-pattern` (gate env) | 0 | 4 tests, 4 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

AC-6 (judgment): a script parsed every top-level `test(…)` statement of the three old files (copies kept outside the
repository) with TypeScript and searched for its exact text in its target file. For `s10`, it first removed `S10: `
from the name. Result: 27 of 27 tests are in their target file byte for byte (19 from `s1`, 7 from `s2`, 1 from
`s10`). The split tests each run one input, and each of the four files opens with one line.

## Failing before the change

The ratchets were changed first, before any file moved:

```
node --test --test-name-pattern='T-29' test/structure.test.ts
exit 1 · tests 3 · pass 1 · fail 2
✖ T-29: every test file sits at its subject, except the listed ones
  + 'test/s1-spawn.test.ts', + 'test/s10-doorbell.test.ts', + 'test/s2-herdr.test.ts'
    (actual has them; UNPLACED does not)
✖ T-29: no test file is named s<N>- or u<N>-, except the listed ones
  + the same three files   (actual has them; NUMBERED does not)
```

The split tests of Change 6 pass at `HEAD` `dd3dbc5d` by design. They check the same refusal with the same expected
values as the test they replace, one input each.

## Deviations from the ticket

1. **The two spawn tests of `s2` share the plant of the `s1` tests.** One plant per file (`## Risk`), so in
   `test/cli/spawn.test.ts` they run on the plant that the 19 tests of `s1` used before them. In `s2` they ran first,
   on a plant with no job. They come last in the file, since a job's end in Herdr leaves a detached closer that writes
   the job's log, and some tests of `s1` compare snapshots. Their bodies read the label and the job folder from the
   record, so the jobs of `s1` change nothing they assert. They pass (AC-1).
2. **`handJob` and `quiet` are in both new files**, as other small helpers of the test files are (`fresh` is in six
   of them). Their bodies are unchanged.
   - The doc comment of `quiet` is new. The old reason was "a job's end in the shared plant leaves a detached closer
     that writes the job's log", and it is true in neither new file: no job runs in their shared plants.
   - The new reason: the snapshots then hold only the job of that test.
3. **The environment in `test/cli/open.test.ts` and `test/cli/diff.test.ts` has no `LIMEN_REAP_CONFIRM_MS`.** This
   test knob sets the reaper's wait for a dead running job. The open and diff tests use done jobs written by hand, so
   no reaper runs. The spawn tests in Herdr keep the knob, and the environment of all three files is otherwise the one
   of `s2`.
4. **The old openings are gone, and with them their lists.** Each identifier of the old openings of
   `test/cli/spawn.test.ts` and `test/cli/github.test.ts` still stands in a comment of its file (a script checked each
   one). The same holds for the openings of the three moved files: R-181, T-38, A-033 and R-131.
5. **The proof runs in the gate's environment.** In a plain run with `TMPDIR` under `/tmp`, 26 of the 186 tests of
   AC-2 fail, all in `test/cli/github.test.ts`, the moved doorbell test included.
   - The poller refuses its key and state under `/tmp` (mode 1777): most failures name "unsafe owner or permissions
     on /tmp", `GITHUB_CONFIG`.
   - The others fail on what the refused poll did not do: a state file it never wrote, or exit 4 where 0 was
     expected.

   `adrian-rebuild/tools/gate-env.mjs` gives every gate and `fails-before.mjs` run a private `TMPDIR` for this reason.
   So the AC runs in Proof use that environment, through a script in the OS temporary folder that calls `gateEnv` and
   then `node --test`. This is the environment the gate uses, not a second try for a green run.

## Open points

1. **Other fake Herdrs remain.** Three of them are in the test files:
   - `TAB_HERDR` in `test/cli/spawn.test.ts`, for the T-24 label test;
   - `herdr`, the fake of the moved doorbell test, in `test/cli/github.test.ts`;
   - the shell fake that `doorbell` writes, also in `test/cli/github.test.ts`.

   T-25 would fold all three into `herdrFake`. Change 2 names only `herdrSource`, and Change 7 keeps the doorbell
   test's body, which reads its fake's `prompts.log`. The tests themselves would not change for this: only the
   prompts they read would come from `calls()`.
2. **Shared names in `test/cli/spawn.test.ts`.**
   - The file-level `p`, `env`, `herdr` and `asked`, and the imported hooks `before` and `after`, have the same names
     as locals of other tests: `const p = await plant()`, `const { run, before, after } = refusedSpawn(…)`, and
     `askedJob`'s `asked`.
   - The moved bodies need these names unchanged, and tsc and Biome accept the shadowing.
   - A later test that forgets its own `const p` would use the shared plant with no error.
3. **Pointers to the old files in reserved files.** T-38 (4) in `taste.md` cites `test/s1-spawn.test.ts:37-62`, and
   `audit.md` cites `test/s10-doorbell.test.ts:66-89`. Both resolve at `rebuild-base`, where `check.mjs` reads them
   (`0 errors`), so nothing breaks.
4. **For `fails-before.mjs`**, as for R-083: with `test/structure.test.ts`, the two T-29 tests fail at `HEAD`. The
   moved tests and the split pass at `HEAD` by design.

No change of this ticket is unmeasured: every acceptance criterion is a command run above.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-241.fails
test/structure.test.ts` (2026-12-15) → exit 0: "test/structure.test.ts fail at HEAD (exit 1)"; at `dd3dbc5d` 94
tests, 92 pass, 2 fail: "T-29: every test file sits at its subject, except the listed ones" and "T-29: no test file is
named s<N>- or u<N>-, except the listed ones", since the three files still stand there. The moved tests and the split
of Change 6 pass at HEAD by design (they check what they checked). Its gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-241.gate` → exit 0 (4290/4290, tools 872/872).

## Review

Round 1: PASS with six notes (`review.md`): notes 1 and 3 (the fake Herdr's comment on concurrent calls, and the two
other fake Herdrs) go to R-246's notes in `plan.md` → `## Tickets` (D-092); notes 2, 4, 5 and 6 unchanged, with
their reasons.

## Measurement

measured: the moved tests run in the gate (4290/4290); no metric of `plan.md` → `## Measurement` concerns them.
