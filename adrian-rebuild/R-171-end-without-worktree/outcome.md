<!-- PL: Wynik R-171 (A-102, D-234 (5)), zamknięty 7.12 przez `limen-rebuild-87` (bramka zielona, recenzja PASS). Centralny runner gita sprawdza folder roboczy przed
uruchomieniem: brakujący folder to GIT_FAILED „git cannot run in <folder>: the folder does not exist”, bez ponowienia
i bez zastępczego /usr/bin/git, więc ENOENT po uruchomieniu znaczy już tylko brak gita. Liczenie commitów joba, którego
worktree nie powstał, zapisuje błąd poboczny „the worktree <path> does not exist, so no commit is counted”. Trzy nowe
testy padają przed zmianą na własnej asercji z oczekiwanego powodu i przechodzą po niej; pełnej bramki nie uruchamiałem
(D-161 (a)). Stan: szkic do recenzji. -->

# R-171 outcome: the end of a job whose worktree was never made records that, not a missing git

## Done

1. **`src/project/git.ts`, `git` (Change 2).** The runner resolves the working folder once (`folder = resolve(cwd)`)
   and, before the spawn, throws `environmentError("GIT_FAILED", "git cannot run in <folder>: the folder does not
   exist")` when `existsSync(folder)` is false. So neither the retry nor the fallback to `/usr/bin/git` or
   `/usr/local/bin/git` runs for a missing folder, and `gitBin` stays as it was. The spawn uses the same `folder`. An
   `ENOENT` after the spawn keeps today's reading (`gitStartFailure`, `MISSING_TOOL`), which now means git itself. A
   comment above the check says why: Node reports a missing `cwd` as `ENOENT`, the same error as a git missing from
   `PATH` (A-102).
2. **`src/job/finalize.ts`, `countedCommits` (Change 3).** After the check for `base`, `branch` and `worktree`, a
   record whose `worktree` does not exist (`existsSync`) throws `Error("the worktree <path> does not exist, so no
   commit is counted")`. The caller is unchanged: it records the throw as the side failure of channel "commit count"
   and writes `commits: null`. The comment names the case: a launch refused before its worktree was made (A-102).
   Import: `existsSync` from `node:fs`.
3. **Tests (Change 1).**
   - `test/job/finalize.test.ts`: "finalizeJob of a launch refused before its worktree was made records that the
     worktree does not exist and counts no commit". A `starting` worker record names a `worktree`, `branch` and `base`,
     and the folder is never made; the end is `failed`, kind `launch`. The test asserts the record's `commits` is null
     and its side failures are exactly one, `["commit count", "the worktree <path> does not exist, so no commit is
     counted"]`. So no side failure holds "git is not on PATH".
   - `test/project/git.test.ts`, two tests:
     - "GIT_FAILED: a git call in a working folder that does not exist names the folder as missing, not git":
       `commitList` in a missing folder throws `{ class: "environment", code: "GIT_FAILED", message: "git cannot run
       in <folder>: the folder does not exist" }`.
     - "a git call in a working folder that does not exist takes no fallback git: a later call runs the git on PATH":
       a child process puts a stub `git` first on `PATH` (it appends its arguments to a file and exits 0). It calls
       `commitList` in a missing folder, then `isGitRepository` in an existing one. The test asserts exit 0, empty
       stderr, and that the stub ran exactly once, for the later call (`rev-parse --show-toplevel`). The child process
       is needed because `gitBin` is module state, and the earlier tests of the file have set it to `git` already.
   - Each file's opening comment names the new subject.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-171.fails test/job/finalize.test.ts
test/project/git.test.ts` → exit 0: "test/job/finalize.test.ts, test/project/git.test.ts fail at HEAD (exit 1)"; 39
tests, 36 pass, 3 fail. The three are the new tests. Each fails at its own assertion for the expected reason. From
the `.fails` file (the gate's temporary folder shortened to `…`):

- finalize, the launch refused before its worktree:
  ```
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
      commits: null,
      side: [
        [
          'commit count',
  +       'git is not on PATH; Limen keeps each job in a git worktree. Install git 2.36 or newer.'
  -       'the worktree …/limen-finalize-pFTo6C/never-made does not exist, so no commit is counted'
  ```
  This is the side failure of F007's record at a0.6.0's seat window (A-102's Evidence).
- git, the error of a call in a missing folder:
  ```
    Comparison {
      class: 'environment',
  +   code: 'MISSING_TOOL',
  +   message: 'git is not on PATH; Limen keeps each job in a git worktree. Install git 2.36 or newer.'
  -   code: 'GIT_FAILED',
  -   message: 'git cannot run in …/limen-git-4hwWKG/missing: the folder does not exist'
    }
  ```
  The cause is `Error: spawnSync git ENOENT` from the spawn in `git` (`src/project/git.ts`).
- git, the later call after a call in a missing folder:
  ```
  +   calls: '',
  -   calls: 'rev-parse --show-toplevel\n',
      status: 0,
      stderr: ''
  ```
  At `HEAD` the missing folder made the runner take `/usr/bin/git` for the rest of the process, so the later call
  never ran the git on `PATH`.

Before the change I also ran each file alone (`node --test test/project/git.test.ts` → 12 tests, 2 fail;
`node --test test/job/finalize.test.ts` → 27 tests, 1 fail), with the same three failures and messages.

## Proof

All commands ran from the repository root on the laptop (Node 26), on the final tree. Under D-161 (a) I did not run
the full gate (AC-4); the main session runs it.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/finalize.test.ts` (AC-1) | 0 | 27 / 27 pass |
| `node --test test/project/git.test.ts` (AC-2) | 0 | 12 / 12 pass |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-171.fails test/job/finalize.test.ts test/project/git.test.ts` (AC-3) | 0 | 39 at `HEAD`: 36 pass, 3 fail |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings src/project/git.ts src/job/finalize.ts test/job/finalize.test.ts test/project/git.test.ts` (AC-5) | 0 | 4 files |
| `node --test test/structure.test.ts test/references.test.ts` (the scans of `src/` and the comment identifiers) | 0 | 88 / 88 pass |
| `node --test --test-concurrency=4 --test-timeout=180000 test/job/read-only.test.ts test/runtime/pruning.test.ts test/runtime/reap.test.ts test/job/spawning.test.ts test/u10-git-status.test.ts` (other readers of a job's worktree) | 0 | 56 / 56 pass |
| `node adrian-rebuild/tools/check.mjs` (AC-5) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

The 39 tests of the two files after the change (27 + 12) are the same 39 the fails-before run counted.

AC-6 (judgment), the evidence I read:
- `MISSING_TOOL` is built only in `src/platform/requirements.ts`. No file of `src/`, `hook/` or `bin/` branches on
  `MISSING_TOOL` or on the words "not on PATH" of a git error. So a missing folder now reads as `GIT_FAILED`, and no
  reader loses a case.
- The readers that branch on `GIT_FAILED` are `candidateChanges` and `unregisteredChanges` (`src/runtime/pruning.ts`).
  They reach git through `worktreeChanges`, which returns undefined before git runs when `<cwd>/.git` does not exist.
  So a missing folder never reached the runner from them, and their behaviour is the same.
- `startState` (`src/job/read-only.ts`) checks `<worktree>/.git` before git runs, as before.
- The retry ran again at once, with no wait, so no caller could rely on it for a folder about to be made (the
  ticket's Risk).

Unmeasured: none. Every change is shown by a test here; no `plan.md` → `## Measurement` metric applies.

## Deviations

No deviation from the ticket's Change. I settled three details the ticket leaves open:

1. **The `test/project/git.test.ts` bullet is two tests**, one for the error and one for the fallback (T-29 (3): one
   test, one mechanism). The second runs in a child process because `gitBin` is module state.
2. **`<cwd>` in the message is the resolved folder** (`resolve(cwd)`), the folder the check reads and the spawn
   uses. For the absolute paths that callers pass it is the same text.
3. **`countedCommits` throws a plain `Error`**, as the line below it does for a failed `git log`. The caller keeps
   only its message as the side failure's, and nothing reads a class or code there.

## Open points

1. Between `existsSync` and the spawn, the folder is not looked at again. A folder removed in that window still
   reads as git missing (`MISSING_TOOL`), and the fallback can still run for it, as at `HEAD`.
2. Out of scope: `blobTexts` and `gitText` (`src/project/git.ts`) start git themselves, not through `git`. For a
   missing folder, `blobTexts` already throws `GIT_FAILED` with Node's words (`spawnSync git ENOENT`), and `gitText`
   throws `execFileSync`'s raw `ENOENT`. Neither reads it as git missing.
3. The fallback test fails before the change only on a host where `/usr/bin/git` or `/usr/local/bin/git` exists (here
   `/usr/bin/git`). Without them, the `HEAD` runner takes no fallback, and that test passes at `HEAD` too. After the
   change it passes on every host.
4. Out of scope (the ticket's Out of scope): other side failures of an end in a missing worktree, such as the scope's
   readings, keep their own messages.

## Main session's runs

- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-171.fails test/job/finalize.test.ts
  test/project/git.test.ts` → exit 0 (3 of 39 fail at `HEAD`).
- The first gate → exit 1 on a test of the rebuild's tools that R-171 does not touch (`review.md` → Round 1); after the
  `Tools:` change `evidence/fails-before-leftover/`, `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-171.gate` → exit 0 (3165/3165, the tools' tests 798/798).
- Review: round 1 `PASS` (`review.md`).
