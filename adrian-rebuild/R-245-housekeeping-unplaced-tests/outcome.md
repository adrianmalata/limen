<!-- PL: Wynik R-245 (15.12): testy sprzątania z `s9-housekeeping` przeszły do
`test/cli/seat-sweep.test.ts` (dawne `cli/sweep`), a test rejestru pod rywalizacją do `test/project/seat.test.ts`,
każdy z własną rośliną; jedenaście pozostałych plików z listy UNPLACED trafiło do plików swoich podmiotów, więc listy
UNPLACED i NUMBERED zniknęły z `test/structure.test.ts`, a dwa testy T-29 padają na drzewie z HEAD. Wspólne pomocniki
starych plików hostowanych (`HOSTED_FILES`, `writeFiles`, `addHostedFiles`, `jobEnded`) stoją raz w `test/plant.ts`.
Liczba testów jest ta sama przed i po (666 w przebiegu, 660 wywołań `test`), kryteria AC-1–AC-10 są spełnione, a
każdy z dwunastu testów s9 i old-hosted przechodzi uruchomiony sam.
Stan: zrobione; bramka zielona (4293/4293), recenzja PASS w rundzie 1. -->

# R-245 outcome

## What was done

1. **The ratchets** (Change 13, `test/structure.test.ts`, changed first). `UNPLACED` and `NUMBERED` are gone. The
   placement test, now "T-29: every test file sits at its subject, but the files that test the repository", asserts
   that the files no form places are exactly `REPOSITORY_TESTS`'s; the number test, now "T-29: no test file is named
   s<N>- or u<N>-", with a comment naming T-29 (6)'s stage 6 condition (D-270 (3)), asserts that no file of `test/` has
   such a name. The placement rule's own test keeps its data, the three old paths among its misses.
2. **The moves with `git mv`** (Changes 1, 5, 6, 9, 12), staged as renames, the edits after them unstaged:
   - `test/cli/sweep.test.ts` → `test/cli/seat-sweep.test.ts`;
   - `test/picture/serve.test.ts` → `test/picture/picture-serve.test.ts`;
   - `test/project/lanes.test.ts` → `test/spec/lanes.test.ts`, its opening 3 lines → 1;
   - `test/spec/board-view.test.ts` → `test/cli/spec-fix.test.ts`, its opening 2 lines → 1, naming `limen spec fix`
     and the board it generates;
   - `test/cli/old-names.test.ts` → `test/old-names.test.ts`, its relative paths one folder up (its imports, the wake
     hook's URL and nine `await import(…)` lines of its bodies).
3. **s9** (Change 2, Decisions 1–3). The seven sweep tests stand at the end of `test/cli/seat-sweep.test.ts` under a
   section comment from s9's opening line, each with its name and assertions and a plant of its own (`fresh(t)`):
   - `:72`: its plant's own; the FIFO's write goes through an `r+` open kept until the job ended (R-242's form), and
     the job's `--prepare` reads one line (`read -r go`) instead of `cat` to an end of file, which the kept open would
     hold back (as R-244 Deviation 5). `:147-152`, the scratch worktree's removal and the abandon that only readied
     the shared plant for later tests, are gone; the three waits that end the blocked jobs stay. It registers no
     coordinator: it starts no session, and it passes alone without one.
   - `:156`, `:172`, `:192`, `:216`, `:232`: as in s9, each on its own plant already.
   - `:253`: its own plant, and this process registered as its coordinator, since its session's hook must be the
     registered coordinator's. `survivors(dir, pids, boundMs)` waits through the plant's `within` over the plant's
     `.limen/jobs`, with the same bound `ORPHAN_EXIT_MS`; `node:timers/promises` left the file. The session's exit is
     awaited through `once(session, "exit", { signal: t.signal })`, registered before the release, so the test's
     signal bounds it.
   - `dailySweep` is the seat sweep file's `stampOf` and `sweep` (the same `LIMEN_REAP_CONFIRM_MS: "1"`); `dailyLines`,
     `alive`, `wakes`, `ORPHAN_EXIT_MS` and `WAKE` came along; s9's `SESSION` is `COORDINATOR_SESSION`
     (`"sweep-coordinator"`), since the file imports the plant's `SESSION`, a cgroup path.
   - `:305` → the end of `test/project/seat.test.ts`, with its own plant and no registration, under Decision 2's name:
     "40 workspace inits and 8 seat sweeps that meet an older Limen's registry lock folder with a dead owner at once
     leave every workspace registered, and the sweeps drop the two gone folders", and a comment that says how it
     differs from A-087's test (D-029, R-019). Its body is s9's.
   - `git rm test/s9-housekeeping.test.ts`.
4. **The merges** (Changes 3, 4, 7, 8, 10), each test with its name and body but the lines Deviation 1 lists; the old
   file's opening stays as a section comment above its helpers; `git rm` of the old file:
   - `test/cli/land-refusals.test.ts` (51) → the end of `test/cli/land.test.ts`, whose opening went from 7 lines to 1;
   - `test/group-extensions.test.ts` (5) → the end of `test/cli/group.test.ts`;
   - `test/runtime/pi-stores.test.ts` (6) → the end of `test/seat/engine-setup.test.ts`, opening 4 lines → 1;
   - `test/seat/land-owner.test.ts` (19) → the end of `test/seat/owner-channel.test.ts`, opening 3 lines → 1;
   - `test/spec/imports.test.ts` (2) → `test/structure.test.ts`, after the test of the Picture seam.
5. **old-hosted** (Change 11, Decision 1): `:62` → the end of `test/cli/show.test.ts`; `:81` → the end of
   `test/hook/wake.test.ts`; `:109` → the new `test/integrations/github-review.test.ts` (one opening line, temporary
   prefix `limen-github-review-`); `:159` → `test/cli/group.test.ts`. Each of the three that moved into an existing
   file has a one-line comment above it that says R-005 cut hosted jobs or groups, the reason the old file's opening
   gave. `git rm test/cli/old-hosted.test.ts`.
6. **One definition** (Change 15), in `test/plant.ts`, whose opening paragraph names the hosted files:
   - `writeFiles(dir, files)`: old-hosted's and land-refusals' one writer of files by path; `land`, `group` and
     `github-review` import it;
   - `HOSTED_FILES` and `addHostedFiles(dir)`: `show` and `wake` import them, `github-review` `HOSTED_FILES`;
   - `jobEnded(plant, id, signal)`: old-hosted's `ended`, which `show` and `wake` now need; named so, since
     `test/hook/wake.test.ts` holds several locals and a parameter named `ended`.
   In the merged files (Deviation 1): one `NOW`, `UID`, `commitFiles`, `land`, fixture and runner in
   `owner-channel`; one `plannedText` and `writeFiles` in `land`; `COORDINATOR` and `TEAM_ROUTE` in `group`; and the
   wake test's `WAKE_HOOK` for old-hosted's `WAKE`. Where two helpers of one name do different things, one is named by
   what it makes: land-refusals' `ticketJob(p, id, tip)` is `toTicketJob`; pi-stores' `PI` (Pi's package in the
   vendor copy) is `VENDOR_PI`.
7. **Paths outside the files** (Change 14): `src/limit-registry.ts`'s six links name `test/seat/owner-channel.test.ts`,
   `test/cli/land.test.ts` (two), `test/cli/spec-fix.test.ts` (two) and `test/spec/lanes.test.ts`, with the same
   titles; `test/registry.test.ts`'s `spec fix` entry names `test/cli/spec-fix.test.ts`, and its eight
   `WITHOUT_SNAPSHOT` entries `test/old-names.test.ts`, moved to their sorted place; the comments
   `src/spec/map-check.ts:9` (→ `test/structure.test.ts`) and `test/cli/land.test.ts:934` (→
   `test/spec/lanes.test.ts`).
8. **Openings** (Change 16): every file this ticket writes or moves opens with one line, within 120 columns:
   `test/cli/land.test.ts` (7 → 1), `test/seat/engine-setup.test.ts` (4 → 1), `test/seat/owner-channel.test.ts`
   (3 → 1), `test/spec/lanes.test.ts` (3 → 1), `test/project/seat.test.ts` (2 → 1), `test/cli/spec-fix.test.ts`
   (2 → 1), the new `test/integrations/github-review.test.ts`; the others had one. `test/plant.ts` is a helper, not a
   test file, and keeps its paragraph, as R-244 left it.

## Proof

Run from the repository root on the working tree. Per D-161 (a) the main session runs the full gate. "Gate env" is the
private `TMPDIR` of `adrian-rebuild/tools/gate-env.mjs` (`gateEnv`), set by a runner in the session's scratch folder;
the per-file counts come from a counting reporter there, beside the spec reporter.

| Command | Exit | Result |
| --- | --- | --- |
| AC-1: `node --test test/structure.test.ts test/limit-registry.test.ts test/registry.test.ts` (gate env) | 0 | 151 tests, 151 pass, 35.6 s |
| AC-2: `node --test test/cli/seat-sweep.test.ts test/project/seat.test.ts` (gate env) | 0 | 78 tests, 78 pass, 297.2 s |
| AC-3: `node --test test/cli/land.test.ts` (gate env) | 0 | 95 tests, 95 pass, 494.9 s |
| AC-4: `node --test test/cli/group.test.ts test/cli/show.test.ts test/hook/wake.test.ts test/integrations/github-review.test.ts` (gate env) | 0 | 181 tests, 181 pass, 355.1 s |
| AC-5: `node --test test/picture/picture-serve.test.ts test/spec/lanes.test.ts test/seat/engine-setup.test.ts test/seat/owner-channel.test.ts test/cli/spec-fix.test.ts test/old-names.test.ts` (gate env) | 0 | 216 tests, 216 pass, 185.1 s |
| AC-6: `git ls-files --error-unmatch test/s9-housekeeping.test.ts` | 1 | "did not match any file(s) known to git" |
| AC-7: `git grep -n -E '<the twelve old paths>' -- src hook seat bin docs test ':!test/structure.test.ts'` | 1 | no line |
| AC-8: `git grep -n -e 'timers/promises' -e 'delay(' -- test/cli/seat-sweep.test.ts test/project/seat.test.ts` | 1 | no line |
| AC-9: `npx tsc --noEmit` | 0 | no output |
| AC-10: `npx biome check --error-on-warnings <the eighteen files of AC-10>` | 0 | 18 files, no fixes |
| AC-11: the twelve runs below (gate env) | 0 each | 1 test, 1 pass each |
| `node --test test/plant.test.ts` (gate env), for the four helpers `test/plant.ts` gained | 0 | 11 tests, 11 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

AC-7 and AC-8 search the files git knows; the one new file, `test/integrations/github-review.test.ts`, is
untracked until the main session adds it, and holds none of the patterns.

### The test that failed before the change

Change 13 was made first, with the twelve files still in place (the working tree was `HEAD` but
`test/structure.test.ts`):

```
node --test --test-name-pattern='^T-29: ' test/structure.test.ts
exit 1 · tests 3 · pass 1 · fail 2
✖ T-29: every test file sits at its subject, but the files that test the repository
  +   'test/cli/land-refusals.test.ts',
  +   'test/cli/old-hosted.test.ts',
  +   'test/cli/old-names.test.ts',
  +   'test/cli/sweep.test.ts',
  +   'test/group-extensions.test.ts',
  +   'test/picture/serve.test.ts',
  +   'test/project/lanes.test.ts',
  +   'test/runtime/pi-stores.test.ts',
  +   'test/s9-housekeeping.test.ts',
  +   'test/seat/land-owner.test.ts',
  +   'test/spec/board-view.test.ts',
  +   'test/spec/imports.test.ts',
      'test/structure.test.ts',
      'test/templates.test.ts'
✖ T-29: no test file is named s<N>- or u<N>-
  + [ 'test/s9-housekeeping.test.ts' ]
  - []
✔ T-29: a test name holds at most one identifier, except the listed ones
```

After all moves, the same command → exit 0, 3 tests, 3 pass. The tool, on the finished change:
`node adrian-rebuild/tools/fails-before.mjs --out <scratch file> test/structure.test.ts` → exit 0, "fails-before:
test/structure.test.ts fail at HEAD (exit 1)"; at `d3cb946f` 96 tests, 94 pass, 2 fail: the two T-29 scans above.

### AC-11: the counts before and after

Before: each file run at `HEAD` (`d3cb946f`, `git archive` into the scratch folder as a repository of its own, gate
env, one run of all twenty files, 666 tests, 658 pass, 8 skipped, 0 fail; the copy has no vendor copy of Pi, so the
eight tests of `pi-stores` skip there). After: the files of the AC runs above, 666 tests, 666 pass. "Calls" counts
the `test(…)` calls in the file's source (TypeScript's parser); a call in a loop runs more than one test.

| Before (`HEAD`) | Tests run | Calls | After | Tests run | Calls |
| --- | --- | --- | --- | --- | --- |
| `test/cli/sweep.test.ts` | 65 | 65 | `test/cli/seat-sweep.test.ts` | 72 | 72 |
| `test/s9-housekeeping.test.ts` | 8 | 8 | (7 to `seat-sweep`, 1 to `project/seat`) | | |
| `test/project/seat.test.ts` | 5 | 5 | `test/project/seat.test.ts` | 6 | 6 |
| `test/cli/land.test.ts` | 44 | 44 | `test/cli/land.test.ts` | 95 | 95 |
| `test/cli/land-refusals.test.ts` | 51 | 51 | (to `land`) | | |
| `test/cli/group.test.ts` | 71 | 71 | `test/cli/group.test.ts` | 77 | 77 |
| `test/group-extensions.test.ts` | 5 | 5 | (to `group`) | | |
| `test/cli/old-hosted.test.ts` | 4 | 4 | (1 each to `show`, `wake`, `github-review`, `group`) | | |
| `test/cli/show.test.ts` | 33 | 33 | `test/cli/show.test.ts` | 34 | 34 |
| `test/hook/wake.test.ts` | 68 | 68 | `test/hook/wake.test.ts` | 69 | 69 |
| | | | `test/integrations/github-review.test.ts` (new) | 1 | 1 |
| `test/picture/serve.test.ts` | 5 | 5 | `test/picture/picture-serve.test.ts` | 5 | 5 |
| `test/project/lanes.test.ts` | 12 | 12 | `test/spec/lanes.test.ts` | 12 | 12 |
| `test/seat/engine-setup.test.ts` | 55 | 52 | `test/seat/engine-setup.test.ts` | 63 | 58 |
| `test/runtime/pi-stores.test.ts` | 8 (skipped) | 6 | (to `engine-setup`) | | |
| `test/seat/owner-channel.test.ts` | 52 | 52 | `test/seat/owner-channel.test.ts` | 71 | 71 |
| `test/seat/land-owner.test.ts` | 19 | 19 | (to `owner-channel`) | | |
| `test/spec/board-view.test.ts` | 18 | 18 | `test/cli/spec-fix.test.ts` | 18 | 18 |
| `test/cli/old-names.test.ts` | 47 | 47 | `test/old-names.test.ts` | 47 | 47 |
| `test/structure.test.ts` | 94 | 93 | `test/structure.test.ts` | 96 | 95 |
| `test/spec/imports.test.ts` | 2 | 2 | (to `structure`) | | |
| **Total** | **666** | **660** | **Total** | **666** | **660** |

### AC-11: each moved s9 and old-hosted test alone

`node --test --test-timeout=180000 --test-name-pattern='^<name>$' <file>` with the name's regular-expression
characters escaped (gate env):

| From | File | Test | Tests | Pass | Time |
| --- | --- | --- | --- | --- | --- |
| s9 `:72` | `test/cli/seat-sweep.test.ts` | spawn returns before --prepare; the daily prune keeps live, nested, starting and unlanded work, drops and explains the rest | 1 | 1 | 13.4 s |
| s9 `:156` | `test/cli/seat-sweep.test.ts` | prune keeps the worktree of a failed job that holds an untracked file and says why | 1 | 1 | 3.8 s |
| s9 `:172` | `test/cli/seat-sweep.test.ts` | the daily retire keeps the record, branch and worktree of a landed job whose worktree holds an untracked file | 1 | 1 | 3.5 s |
| s9 `:192` | `test/cli/seat-sweep.test.ts` | prune keeps a clean finished worktree that holds a registered worktree with an untracked file, and keeps both | 1 | 1 | 3.3 s |
| s9 `:216` | `test/cli/seat-sweep.test.ts` | prune names the registered worktree below as the cause when it keeps a clean worktree only for it | 1 | 1 | 3.4 s |
| s9 `:232` | `test/cli/seat-sweep.test.ts` | prune names a dirty worktree inside another dirty one with a kept line of its own | 1 | 1 | 3.3 s |
| s9 `:253` | `test/cli/seat-sweep.test.ts` | a killed wrapper is reaped at once, its engine dead; the orphan of a job that ends, is stopped or is reaped is dead after its end; each wakes the coordinator once | 1 | 1 | 9.1 s |
| s9 `:305` | `test/project/seat.test.ts` | 40 workspace inits and 8 seat sweeps that meet an older Limen's registry lock folder with a dead owner at once leave every workspace registered, and the sweeps drop the two gone folders | 1 | 1 | 11.1 s |
| old-hosted `:62` | `test/cli/show.test.ts` | limen status and limen show <id> show an old terminal hosted job as they show it without its hosted files | 1 | 1 | 8.3 s |
| old-hosted `:81` | `test/hook/wake.test.ts` | an old hosted job's _uncertainty receipt is no completion: its pending completion wake still reaches the project's coordinator | 1 | 1 | 6.7 s |
| old-hosted `:109` | `test/integrations/github-review.test.ts` | matchedGithubJob matches a GitHub job without a hosted file and an old hosted one, and refuses another shape | 1 | 1 | 0.9 s |
| old-hosted `:159` | `test/cli/group.test.ts` | limen group status reads a run.json that a group start with --tab wrote | 1 | 1 | 2.9 s |

AC-11 (judgment), evidence: every test of the twelve files stands in the file Change names, under its name (`:305`
under Decision 2's) and with its assertions; Deviation 1 lists each line that differs. No s9 test reads a state
another left: each makes its plant (`fresh(t)` or `plant()`), and none reads a file-level variable. s9's moved tests
wait through `until`, `within` (`survivors`), `release`, `waitJob`, the test's signal (`once(session, "exit", …)`)
and `r+` FIFOs (`:72`'s gate, `:305`'s `hold`), and `:305` through its children's `done` (Open point 4). Each helper
is defined once (What was done, item 6), and every file of Change 16 opens with one line (item 8).

## Deviations from the ticket

1. **Lines of moved bodies that changed**, each a name the merge or the move needed, or a wait AC-11 names. A
   comparison of each test's whole source at `HEAD` with the test of the same name now (TypeScript's parser, a script
   in the session's scratch folder) finds, of the 242 tests of the twelve files, 205 the same text but for
   whitespace, 36 that differ only as below, and one, s9's `:305`, under Decision 2's name.
   - `land-owner` (19): `fixture(t)` → `ownerStepFixture(t)`, the owner channel file's `fixture` of its one project
     `synchronizer` with land-owner's LIMEN_COPY_ROOT and Limen home; `run(f)` → `ranChannel(f)`, the file's `run`
     with its `recording` and land-owner's assertion of exit 0; `github(f)` → `githubMain(f)` (2), the same git call;
     the last test's `calls` holds the file's `Call` entries, so its filter reads `({ argv })`. Its `NOW` is the
     file's (2026-12-02; land-owner's 2026-12-03 was read only as `NOW`), its `land` is the file's (the same merge and
     marker), and the file's `commitFiles` takes land-owner's `--allow-empty`, which a commit with files ignores.
   - `land-refusals` (3): `ticketJob(p, id, tip)` → `toTicketJob(p, id, tip)`, since `land`'s `ticketJob(p)` spawns a
     job of the ticket; `plannedText` is `land`'s, whose `opened:` is 2026-12-08 where land-refusals' was 2026-12-01,
     a date no assertion reads.
   - `old-hosted` (3): `ended` → `jobEnded` (2); `WAKE` → the wake test's `WAKE_HOOK`, which made Biome wrap that
     line; the temporary prefix `limen-old-hosted-` → `limen-github-review-` (Change 11).
   - `old-names` (9): `await import("../../src/…")` → `await import("../src/…")`, one folder up (Change 12).
   - s9 `:72` and `:253`: What was done, item 3. Also two comments of `:72` point at the tests "above" instead of
     `test/cli/sweep.test.ts`, and `:253`'s stop reason `"s9"` is `"the test stops it"`, test data that lost the s9
     mark as R-244's lost the s8 mark.
2. **`group-extensions`' copies**: its `coordinatorEnv` (`{}`) is the group file's `COORDINATOR` (`{}`, with the same
   reason), and its `team` route (`fixture`/`fixture`) is the plant's `TEAM_ROUTE` (`fake`/`fake-1`), which the
   group file's other group tests publish; no assertion reads a route's provider or model. Its comment "Two
   concurrent starts ending in one run is s8's first test" names that test as it stands now, in the same file.
3. **Reason comments** above the three old-hosted tests that joined existing files (What was done, item 5), since
   the old file's opening carried the reason, and above `:305` (item 3), which says how it differs from A-087's test
   (Decision 2).
4. **`jobEnded`, not `ended`**, in `test/plant.ts` (What was done, item 6).

## Open points

1. **`test/cli/continue.test.ts` keeps its own `ended`**, the same function as the plant's `jobEnded` now. The file
   is none of this ticket's; a later ticket that writes it can import `jobEnded` (T-25).
2. **`fresh(t)`**, a plant removed after the test, is defined in eight test files, `seat-sweep` and `land` among
   them; it came into `land` with land-refusals' tests, and the copies are older than this ticket.
3. **Locals that share a module helper's name**, legal and unchanged from the moved bodies: `:72`'s `archived` (the
   folder in the job archive) beside the seat sweep file's `archived(p, id, at)`; one engine-setup test's `installed`
   (a line of output) beside pi-stores' `installed(t)`; one land test's `done` (a path) beside land-refusals'
   `done(p, signal)`.
4. **`:305` waits for its 48 processes' end** through the plant's `start(…).done`, the close of each child, as at
   `HEAD`: an event and no timer, bounded by the suite's test timeout, outside AC-11's list of waits but no real
   waiting as the inventory's §4 item 4 defines it (no timer, no `timers/promises`).
5. **Time**: `test/cli/seat-sweep.test.ts` gains seven tests on plants of their own (3.3–13.4 s each alone), where s9
   shared one plant across `:72`, `:253` and `:305`; and `test/cli/land.test.ts` now runs land-refusals' 51 tests
   after its own 44 in one process, where the gate ran the two files side by side. The AC runs above took 297.2 s
   (AC-2) and 494.9 s (AC-3) while up to two other test runs of this session ran beside them; the gate runs files four
   at a time, so the land file's length adds to the gate's wall time only where it is the longest.
6. **For `fails-before.mjs`**: with `test/structure.test.ts`, the two T-29 scans fail at `HEAD`, where the twelve
   files stand, and its 94 other tests pass there, the two moved A-048 scans among them (`## Proof`). The moved tests
   pass at `HEAD` by design.

## Measurement

No change of this ticket is unmeasured: every criterion is a command run above, and the gate measures the tests. No
metric of `plan.md` → `## Measurement` concerns test files.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-245.fails`
→ exit 0: the fifteen new and changed test files, copied over HEAD, "fail at HEAD (exit 1)"; 702 tests, 689 pass,
5 fail, 8 skipped (the vendor copy's tests, which the copy of HEAD lacks). The five failures, all in
`test/structure.test.ts` or `test/registry.test.ts`:

- "T-29: every test file sits at its subject, but the files that test the repository" and "T-29: no test file is
  named s<N>- or u<N>-": the twelve files of `UNPLACED` and the s9 file stand at HEAD. These are the ticket's failing
  tests.
- "runtime remains dependency-free and TypeScript basenames stay unambiguous" (467 !== 469), "T-38: every CODE test
  of a change command's own or a shared code compares the shared snapshot, except the listed ones, and no listed one
  does" and "T-27: the casts in test/ other than as const stay at most their own baseline count": the copy of HEAD
  keeps a file that the change deletes or moves beside its new copy (the tool skips deletions), so
  `test/cli/old-names.test.ts` and `test/old-names.test.ts`, and `test/project/lanes.test.ts` and
  `test/spec/lanes.test.ts`, share their basenames, old-names' tests stand twice, and the merged files' casts count
  twice. In the working tree all three pass (AC-1, the gate).

The gate, `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-245.gate` → exit 0: 4293 tests,
4293 pass (the count of R-244's gate); the tools 872/872.
