<!-- PL: Wynik R-170 (A-101, D-233), szkic implementera z 6.12 wieczorem. Test na gicie 2.56.1 pokazał, że każdy ruch
`main` przez `HEAD` (commit, amend, reset --hard wstecz, merge fast-forward) daje linię `refs/heads/main`, więc hak ocenia
już tylko te linie, a gałąź `HEAD` z `git symbolic-ref` wypadła; słowa odmów zostały bez zmian. Cztery nowe testy
(odłączony worktree, odłączony HEAD, spawn recenzji z sesji, migracja haka a0.6.0 z fiksturą) padają przed zmianą
z oczekiwanego powodu; bramka sesji głównej zielona (3135/3135, narzędzia 773/773), recenzja PASS w rundzie 1.
Zachowanie gita 2.53 na seacie sprawdzają kroki 6.7 i 6.8. Stan: zamknięty. -->

# R-170 outcome: a review's detached worktree passes the hook on `main`

## What was done

1. **The rule, from git's own transactions (Change 1).** A new test, "T-22: git gives a line of refs/heads/main to
   each move of main through HEAD in the main checkout: a commit, an amend, a reset --hard back and a fast-forward
   merge" (`test/project/main-guard.test.ts`). It installs a hook that logs each line git gives in `prepared`, then
   runs the four moves in the main checkout on `main`, from a session's process (`LIMEN_SESSION=coordinator`, no
   `LIMEN_MAIN_BY`). On the laptop's git 2.56.1 each of the four moves `main` and gives a line `<old> <new tip>
   refs/heads/main`. That is the ticket's first branch: the hook judges only lines of `refs/heads/main` and drops its
   `HEAD` branch. Because no move went without a `refs/heads/main` line, no `## Decisions` entry is needed. The test
   passes before and after the change on purpose: it records how git behaves, and the rule depends on that.

   For reference, a throwaway probe outside the repository (`git init` in the OS temporary folder, a logging hook, git
   2.56.1) logged these `prepared` lines. Lines git gives for `AUTO_MERGE` with zero ids are left out:

   | Command in the main checkout on `main` | Lines |
   |---|---|
   | `git commit` | `<tip> <new> refs/heads/main` |
   | `git commit --amend` | `<tip> <new> refs/heads/main` |
   | `git reset --hard HEAD~1` | `0… <tip> ORIG_HEAD`, `<tip> <parent> refs/heads/main` |
   | `git merge --ff-only <ahead>` | `0… <tip> ORIG_HEAD`, `<tip> <ahead> refs/heads/main` |
   | `git update-ref HEAD <sha>` | `0… <sha> refs/heads/main` |
   | `git worktree add --detach <path> <c>` | `0… <c> HEAD`, `0… <c> ORIG_HEAD`, `<c> <c> HEAD` |
   | `git checkout --detach HEAD~1` | `0… <parent> HEAD` |
   | `git update-ref --no-deref HEAD <c>` | `0… <c> HEAD`, `0… ref:refs/heads/main HEAD` |

   On 2.56.1 none of the moves of `main` gave a `HEAD` line. Each write of `HEAD` alone gave no `refs/heads/main`
   line. The old hook read the worktree's `0… <c> HEAD` against the main checkout's `HEAD`, which names `main`
   (A-101).
2. **`src/project/main-guard.ts`, `mainGuardText`.** The loop's first step is now `[ "$ref" = refs/heads/main ] ||
   continue`. The `named=` variable, `git symbolic-ref --quiet HEAD` and the `HEAD` branch are gone. Everything after
   that is unchanged: the zero-old stand-in, the forward test, `LIMEN_MAIN_BY`, the hold step, and the two refusal
   lines with their `next`. The refusal words (`NO_COMMAND`, `NOT_FORWARD`, `NO_COVER`, `KEPT`, the steps) are
   R-085's and did not change. Three comments now say which lines the hook judges and why a line of `HEAD` alone is
   no move of `main`: the hook file's own comment (two new shell comment lines), the function's JSDoc, and a code
   comment above the loop's first step.
3. **`test/project/main-guard.test.ts`.** Besides the test of item 1, two new cases run from a coordinator session
   with the hook installed:
   - "A-101: a session's git worktree add --detach of a commit ahead of main passes the hook on main and makes the
     worktree". The commit is ahead of `main`, as a review's candidate is.
   - "A-101: a session's git checkout --detach HEAD~1 in the main checkout passes the hook on main, and main stays".

   The hand commit, the amend, the `reset --hard` back, the deletion and the hand merge stay refused by the tests
   that were there before, unchanged. The existing "update-ref HEAD and git commit" test keeps its assertions. Its
   name and comment now say both moves are refused through their `refs/heads/main` line. The file's opening comment
   names the write of `HEAD` alone.
4. **Spawn-level test, `test/job/spawning.test.ts`.** "A-101: a review spawned from a coordinator session with the
   hook on main installed makes its detached worktree at the candidate and starts". The plant's `limen init`
   installed the hook. A branch `feature` points at a commit ahead of `main`. The test then calls `checkedSpawn` and
   `startChecked` for `{ review: true, branch: "feature" }`, with `LIMEN_SESSION=coordinator` in the process
   environment, as the file's other review test does (T-29: this file holds the unit tests of `src/job/spawning.ts`,
   whose `executeWorktree` calls `addDetachedWorktree`). It asserts three things: the guard is `installed`, the
   job's worktree `HEAD` is the candidate, and the job ends `done`.
5. **Migration (Change 4), `test/cli/migrate.test.ts`.** The test is "limen migrate reads a0.6.0's hook on main as
   out of date and replaces it with this release's text". It reads its fixture,
   `test/cli/migrate/reference-transaction-a0.6.0`, which holds a0.6.0's hook byte for byte. The fixture was written
   from `mainGuardText()` at `HEAD` before the change. Only `src/project/main-guard.ts` and
   `src/project/owner-files.ts` shape that text, and both files are byte-identical at the tag `a0.6.0` and at `HEAD`
   (one `sha256sum` of `git archive a0.6.0 <both>` equals that of `git show HEAD:<both>`). The test asserts four
   things: `mainGuardState` reads the fixture as `stale`, `limen migrate` exits 0, it prints `hook on main: replaced
   .git/hooks/reference-transaction`, and the file then equals `mainGuardText()`. No code of `migrate` or `init`
   changed: `installMainGuard` already replaces a `stale` hook. The file's opening comment names a0.6.0's hook.
6. **Docs (Change 5).** `grep` in `docs/`, `templates/`, `README.md`, `src/` and `hook/` found one sentence saying
   the hook judges `HEAD` while it names `main`: the JSDoc of item 2. The docs (`docs/setup.md` → The hook on `main`,
   `docs/commands.md`, `docs/seat/README.md`, `templates/manual.md`) say only "a commit or move of `main`", which still
   holds, so no doc changed. `adrian-rebuild/tools/seat-check.mjs` and `test-seat-check.mjs` did not change: no
   subject they cite was renamed, and they read `mainGuardText()` and the refusal words, which stay.

## Proof

All commands ran from the repository root on the laptop (git 2.56.1, Node 24), after the change. Under D-161 (a) the
full gate (AC-5) was not run: the main session runs it.

| Command | Exit | Tests |
|---|---|---|
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings src/project/main-guard.ts test/project/main-guard.test.ts test/job/spawning.test.ts test/cli/migrate.test.ts` | 0 | 4 files |
| `node --test test/project/main-guard.test.ts` (AC-1) | 0 | 28 / 28 pass |
| `node --test --test-timeout=180000 test/job/spawning.test.ts` (AC-2) | 0 | 9 / 9 pass |
| `node --test --test-timeout=180000 test/cli/migrate.test.ts` (AC-3) | 0 | 75 / 75 pass |
| `node --test --test-timeout=180000 test/cli/init.test.ts` (installs the hook) | 0 | 28 / 28 pass |
| `node --test --test-timeout=180000 test/cli/status.test.ts` (names a stale hook) | 0 | 49 / 49 pass |
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (reads `mainGuardText()`) | 0 | 328 / 328 pass |
| `node --test test/boundary.test.ts` (test names, comments) | 0 | 43 / 43 pass |
| `node --test test/references.test.ts` (identifiers in comments) | 0 | 4 / 4 pass |
| `node --test test/structure.test.ts` | 0 | 84 / 84 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | — |

Every row is a run on the final tree. The two shell comment lines of the hook's text were rewrapped once after a first
round of these runs, and every row ran again after that.

## Fails before

Before the change, with the new tests in place, each new case failed for the expected reason (the runs in this
session, git 2.56.1):

- `node --test --test-name-pattern="A-101|…" test/project/main-guard.test.ts`: 7 tests, 5 pass, 2 fail.
  - worktree add --detach: exit 128, `refused: main moves only through a Limen command, and this coordinator
    session ran none, so the owner channel would never publish it; your files and the index are kept` / `next: limen
    ticket new "<what becomes true>"` / `fatal: in 'prepared' phase, update aborted by the reference-transaction
    hook`. No worktree was made, and `main` was unchanged.
  - checkout --detach HEAD~1: exit 128, `refused: this would take 57fc6aa99e1f off main, which moves only forward
    outside the seat sweep's hold step; your files and the index are kept`. `HEAD` stayed at `main`'s tip.
- `node --test --test-name-pattern="A-101" test/job/spawning.test.ts`: 1 test, 0 pass, 1 fail. `startChecked`
  rejected with `LimenError` `class: 'environment'`, `code: 'GIT_FAILED'`. The message was `Preparing worktree
  (detached HEAD 498c0ea)` / `refused: main moves only through a Limen command, and this coordinator session ran
  none, …` / `fatal: in 'prepared' phase, update aborted by the reference-transaction hook`, thrown at
  `addDetachedWorktree (src/project/git.ts:296)` ← `executeWorktree (src/job/spawning.ts:901)`. This is A-101's
  seat symptom.
- `node --test --test-name-pattern="a0.6.0" test/cli/migrate.test.ts`: 1 test, 0 pass, 1 fail. The actual value was
  `[ 'installed', 0, 'hook on main: .git/hooks/reference-transaction is current', true ]`; the expected value was
  `[ 'stale', 0, 'hook on main: replaced .git/hooks/reference-transaction', true ]`.

After the change, the main session's run of AC-4 as amended (the fixture as a fourth path, since the tool copies
into its `HEAD` copy only the paths it is given and the fixture is new): `node adrian-rebuild/tools/fails-before.mjs
--out node_modules/.rebuild-review/R-170.fails test/project/main-guard.test.ts test/job/spawning.test.ts
test/cli/migrate.test.ts test/cli/migrate/reference-transaction-a0.6.0` → exit 0, "test/project/main-guard.test.ts,
test/job/spawning.test.ts, test/cli/migrate.test.ts fail at HEAD (exit 1)", 112 tests, 108 pass, 4 fail: the four new
cases, each for its reason (the two hook cases and the spawn with the hook's refusal and "update aborted by the
reference-transaction hook", the migrate case with `installed` / `… is current`). The implementer's first run with the
ticket's first command, without the fixture, failed the migrate case on `ENOENT` instead, which led to the amendment.
The gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-170.gate` → exit 0, 3135/3135,
tools 773/773.

## Deviations from the ticket

1. AC-4's command was amended by the main session after the implementer's run, to list the fixture (see Fails
   before); the code and tests do not differ from the ticket.
2. Change 5: no doc changed. No sentence in `docs/` or `templates/manual.md` said that the hook judges `HEAD`, and
   their "a commit or move of `main`" still holds. Only the JSDoc said it, and item 2 replaced it.

## Unmeasured

- `unmeasured`, no `plan.md` → `## Measurement` metric applies. Whether the seat's git 2.53.0 also gives every move of
  `main` through `HEAD` a `refs/heads/main` line was not tested here: the rule's test ran on the laptop's 2.56.1, and
  that 2.53 behaves the same is `guessed`. The ticket's Risk names where it shows: `## Deployment` 6.8's review spawn
  and 6.7's block `guard` (its detach line already expects a pass). Running the new main-guard tests on the seat's git
  would answer it before 6.8.

## Open points

1. Out of scope (the ticket's Out of scope): the failed review record's "git is not on PATH" (A-101's last sentence)
   is not explained here.
2. After a0.6.1's deployment, and until `limen migrate` runs in each project, `limen status` names each seat project's
   hook as `Hook on main out of date: <path> holds an older text`. a0.6.0's hook keeps refusing review spawns until
   then (the ticket's Migration).
3. `git update-ref --no-deref HEAD <c>` in the main checkout now passes from a session, as `git checkout --detach`
   does: it detaches `HEAD` and leaves `refs/heads/main` where it is (probe, item 1). No test covers this command.
4. If some git version reported a move of `main` only as a line of `HEAD`, a session's process would make that move
   unrefused (the ticket's Risk). None of the four moves, nor `update-ref HEAD`, does so on 2.56.1. The owner channel's
   coverage rule still holds such a commit.
5. From review round 1, note 1: the fact test's logging hook also runs on `git branch ahead`, run after the hook is
   installed but with no `TRANSACTION_LOG`, so its `>>"$TRANSACTION_LOG"` prints "cannot create : Directory
   nonexistent" into the suite's output (`R-170.gate`); the result is unaffected, since the log is reset before each
   move. A later test change may set the log first (D-092).
