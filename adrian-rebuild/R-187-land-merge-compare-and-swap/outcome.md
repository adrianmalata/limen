<!-- PL: Wynik R-187: merge `limen land` budowany jest poza checkoutem przez `git merge-tree
--write-tree` (git 2.38 jako sprawdzana cecha), a cel przesuwa `moveMain` od HEAD trzymanego przez validate, metodą
compare-and-swap; `closeFailure` mówi, że merge jest zapisany, a nic nie zapisało tylko zamknięcie; land, który nic nie
zamyka, zapisuje sam board własnym commitem; sześć poleceń piszących board odmawia w zakresie joba (`BOARD_IN_JOB`).
Poprawka F1 (runda 1, decyzja (6)): validate landu odrzuca z UNCOMMITTED_OVERLAP każdy plik, którego odmówiłby mover
(`uncommittedOnMove`), także plik ignorowany. Bramka sesji głównej 3574/3574, narzędzia 800/800; recenzja zamknięta
w rundzie 2 (PASS), uwagi nieblokujące w Open points. Stan: done. -->

# R-187 outcome

## What was done

- Change 2, `src/project/git.ts`: `mergeTree(cwd, ours, theirs)` runs `git merge-tree --write-tree --no-messages -z
  --name-only` and returns `{ kind: "merged", tree }` or `{ kind: "conflicted", paths }` (sorted, each once); exit
  codes other than 0 and 1 are GIT_FAILED. `mergeMessage(cwd, commit, branch)` gives the `git fmt-merge-msg --no-log`
  message that `mergeCommit` used. `mergeCommit` and `abortMerge` are removed: nothing else called them.
- Change 3, `src/job/landing.ts`: validate holds `the HEAD of <target> in <repository>` (`before`) as a held fact.
  `mergeStep` builds the target commit with `landedCommit`: `before` when the tip is already in it, the tip by
  fast-forward when `before` is its ancestor, or `commitMergeTree(tree, [before, tip], mergeMessage(...))`. A conflict
  throws MERGE_FAILED (environment, exit 4) and names each conflicted path (`shownField`). The target moves through
  `moveMain` from `before` with `by: "land"`. Its `headMoved` and `uncommitted` failures are STATE_CHANGED and name what
  changed. Its `beforeMove` is the new test seam, and its `afterMove` writes the `landed` marker (`from: before`).
  `mergedFrom` is removed, and so is the plan's `dirty` field, which only the abort read. `LandInjection` gains
  `beforeMove`.
- Change 4: `closeFailure` and the new `boardFailure` share `afterMergeFailure`. A refusal of the step's validate, or a
  STATE_CHANGED from its re-read or its compare-and-swap, ends the land in STATE_CHANGED. Its message is `job <id>
  merged onto <target>, and that merge is written; only its close wrote nothing, so its tickets stay active, and a run
  again of the land closes them: <what changed>`. What changed is the refusal's own words, or the close's held facts
  (`the active tickets <codes> or HEAD of <root> changed after the close checked them`). The message never carries the
  runner's "so it wrote nothing".
- Change 5: a land that closes nothing (`--keep-open`, a record that names no ticket, or no active ticket) runs
  `closeNothing`. Its `boardOperation` validate holds the project's HEAD while `boardDiffers` and `boardRefusal` pass
  (`staleHead`). It takes the ticket-lanes lock and makes one `commitOnHead` with `entries: async () => []`, the subject
  `Board: after the land of job <id>` and `commandTrailer("land", id)`. The commit is recorded as `closed.sha`, or
  `null` when the board is already as generated.
- Change 6, `src/spec/lanes.ts`: `boardCommand(command, operation)` wraps an operation so that its validate refuses
  first with `BOARD_IN_JOB` inside `ownJobScope()`. The message names the scope, says that only Limen's commands on the
  project's main write the board, and that a job commits its ticket files with git commit and its land writes the board;
  `next` is null. Its callers are the command paths of `ticket start`, `drop`, `renumber` and `commit`
  (`src/spec/ticket-moves.ts`), `ticket done` (`src/spec/ticket-folders.ts`) and `spec fix` (`src/spec/spec-fix.ts`).
  `startOperation` itself is unchanged, so a worker's spawn is not affected. `src/registry.ts` adds `BOARD_COMMAND =
  [...BOARD_WRITE, "BOARD_IN_JOB"]` to those six entries only; spawn keeps `BOARD_WRITE`.
- Change 7, `src/platform/requirements.ts`: the git probe runs, in its bare repository, `worktree list --porcelain -z`,
  then `mktree` (the empty tree), two `commit-tree` commits with a fixed identity (`PROBE_IDENTITY`), and `merge-tree
  --write-tree` of the two. MISSING_FEATURE names the feature that failed (`git worktree list --porcelain -z` or `git
  merge-tree --write-tree`) and what Limen does with it. `NEWER_GIT` is `Install git 2.38 or newer.`
- Change 8: `docs/commands.md` describes land's merge outside the checkout and the compare-and-swap, fast-forward,
  merge commit and conflict (MERGE_FAILED), the marker's `from`, the board's commit after a land that closes nothing,
  the new close failure, and `BOARD_IN_JOB` for the six commands. `docs/setup.md` names git 2.38 and `merge-tree`. Header
  comments are updated in `landing.ts`, `lanes.ts`, `ticket-moves.ts`, `ticket-folders.ts`, `spec-fix.ts` and
  `main-move.ts` (land added to the movers).
- Tests (Change 1):
  - `test/job/landing.test.ts`: three new tests, for a commit on the target in `beforeMove`, for a hold step's move of
    the target in `beforeMove`, and for the close's held facts changing before its lock (`closeChecked`).
  - `test/cli/land.test.ts`: a content merge of one file in hunks apart. The fast-forward test now also asserts that the
    target moved to the tip itself. Two board-commit tests (`--keep-open`, and a record that names no ticket) and one
    no-commit test are new.
  - `test/cli/land-refusals.test.ts`: the old MERGE_FAILED test, which asserted the abort, is replaced by two tests:
    with and without an uncommitted file, each comparing the snapshot and the index, with no `MERGE_HEAD`.
  - `test/cli/ticket.test.ts`: the BOARD_IN_JOB test runs the six commands in a job's scope.
  - `test/platform/requirements.test.ts` and `test/cli/init.test.ts`: a git without `merge-tree --write-tree`.
  - `test/project/git.test.ts`: two unit tests of `mergeTree`.
  - `test/plant.ts`: `pathWithOldGit(plant, option = "-z")` now builds its git with the new exported `oldGit(folder,
    option, path)`.

### Fix round 1: F1 (`ticket.md` → Decisions (6))

- `src/job/landing.ts`, `checkCheckoutBeside`: after the `TARGET_STAGED` check, validate now lists the files to
  refuse with the mover's own listing, `uncommittedOnMove(repository, before, [...mergePaths(repository, tip)])`
  (`src/project/main-move.ts`). That listing names a file the worktree changes, one the index lacks (ignored or not),
  and one the index changes against `before`. Each such file is refused with UNCOMMITTED_OVERLAP (exit 1, `next` the
  land itself). Before, validate compared `git status`'s paths with the merge's paths, and `git status` skips ignored
  files. The function now takes `{ before, tip }`, and `before` is the target's HEAD that validate already holds. A
  listing that git cannot make (`undefined`) is GIT_FAILED, exit 4, as in `limen replay`'s `refuseOverlap`. Validate
  holds this read as before, under the same label. The message now says `uncommitted work, changed, untracked or
  ignored, in files this land would change: <files>; commit them or move them aside first`. `moveMain` and its listing
  are unchanged. The header comments of `checkCheckoutBeside` and `mergeChecks` say so.
- `docs/commands.md`: the UNCOMMITTED_OVERLAP item of land's refusals now names untracked and ignored files, which the
  move of the target would refuse to overwrite.
- `test/cli/land-refusals.test.ts`: one new test, "UNCOMMITTED_OVERLAP: land of a branch that commits a path the
  checkout holds as an ignored file exits 1, names the file, keeps it, and leaves HEAD, the index and the checkout as
  they were". The job's branch commits `build/out.txt`. After that commit, the test writes `build/` to the
  repository's `info/exclude` and puts another `build/out.txt` in the target's checkout. The order matters because the
  job's worktree shares `info/exclude`. The test asserts exit 1, the outcome, that the text names the file, the
  snapshot, `git ls-files --stage`, the file's content, and no `landed` marker.

## Proof

Run from the repository root after the change (D-161 (a): no full gate here):

- `node --test test/job/landing.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts test/cli/ticket.test.ts
  test/platform/requirements.test.ts test/cli/init.test.ts test/project/git.test.ts test/help.test.ts
  test/registry.test.ts` → exit 0: tests 294, pass 294, fail 0 (AC-1 to AC-5).
- Neighbouring files that land, close or scan imports, run as a check:
  - `node --test test/structure.test.ts test/config.test.ts test/references.test.ts test/operation.test.ts` → exit 0:
    tests 138, pass 138.
  - `node --test test/cli/continue.test.ts test/cli/replay.test.ts test/project/coverage-rule.test.ts
    test/project/main-guard.test.ts test/parser.test.ts test/job/reference.test.ts test/cli/old-names.test.ts` → exit 0:
    tests 216, pass 216.
  - `node --test --test-name-pattern="daily retire|hold" test/cli/sweep.test.ts` → exit 0: tests 16, pass 16.
  - `node --test test/spec/board-view.test.ts` → exit 0: tests 18, pass 18.
- `npx tsc --noEmit` → exit 0, no output.
- `node adrian-rebuild/tools/check.mjs` → exit 0 (`0 errors`).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- `npx biome check --error-on-warnings` on the 17 changed `.ts` files (the AC-8 list among them) → exit 0, `Checked 17
  files … No fixes applied.`
- AC-7, the gate (`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-187.gate`): not run here;
  the main session runs it (D-161 (a)).

Fix round 1 (F1), run from the repository root after the change (D-161 (a): no full gate here):

- `node --test test/cli/land-refusals.test.ts test/cli/land.test.ts test/job/landing.test.ts test/cli/replay.test.ts
  test/help.test.ts test/registry.test.ts` → exit 0: tests 156, pass 156, fail 0. `replay.test.ts` is included because
  replay uses the same `uncommittedOnMove`, and `help.test.ts` because it reads `docs/commands.md`.
- `npx tsc --noEmit` → exit 0, no output.
- `npx biome check --error-on-warnings` on the AC-8 list (`src/job/landing.ts src/project/git.ts
  src/platform/requirements.ts src/registry.ts test/job/landing.test.ts test/cli/land.test.ts
  test/cli/land-refusals.test.ts test/cli/ticket.test.ts`) → exit 0, `Checked 8 files … No fixes applied.`
- `node adrian-rebuild/tools/check.mjs` → exit 0 (`0 errors`).
- `npx biome check --error-on-warnings adrian-rebuild` → exit 0.

The main session's runs (protocol step 4), on the tree after F1:

- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-187.gate` → exit 0: tests 3574, pass
  3574, fail 0; the tools' tests 800, pass 800 (round 1's run: 3573/3573, 800/800).
- AC-6: `node adrian-rebuild/tools/fails-before.mjs` with the AC-6 list → exit 0, below.

## Fails before

The main session's run after fix round 1 (F1): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-187.fails test/job/landing.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts
test/cli/ticket.test.ts` → exit 0 (round 1's run: 190 tests, the same 8 without F1's):

```
fails-before: test/job/landing.test.ts, test/cli/land.test.ts, test/cli/land-refusals.test.ts, test/cli/ticket.test.ts fail at HEAD (exit 1)
ℹ tests 191
ℹ pass 182
ℹ fail 9
✖ UNCOMMITTED_OVERLAP: land of a branch that commits a path the checkout holds as an ignored file exits 1, names the file, keeps it, and leaves HEAD, the index and the checkout as they were
✖ BOARD_IN_JOB: ticket start, drop, renumber, commit and done and spec fix in a job's scope each exit 1 naming the scope before any write, and leave the snapshot identical
✖ MERGE_FAILED: a land that conflicts beside an uncommitted file exits 4, names each conflicted path, keeps the file, and leaves HEAD, the index and the checkout as they were
✖ MERGE_FAILED: a land that conflicts exits 4 with the land in next, names each conflicted path, and leaves HEAD, the index and the checkout as they were, with no MERGE_HEAD
✖ a close whose held facts change before its lock fails with a message that says the merge onto the target is written and only the close wrote nothing
✖ a commit made on the target after land built its merge and before the target moves ends the land in STATE_CHANGED: nothing merged, no landed marker, and the commit stays the target's tip
✖ a hold step's move of the target off a commit after land built its merge ends the land in STATE_CHANGED, and the target stays at that commit's parent
✖ a land of a job whose record names no ticket, of a branch that adds a ticket, ends with a commit after the merge that writes only the board, recorded as the closed step
✖ a land with --keep-open of a branch that adds a ticket ends with a commit after the merge that writes only the board, with the land's trailer, recorded as the closed step, and ticket check passes
```

Why each failed at `HEAD` (the full run is in `node_modules/.rebuild-review/R-187.fails`):

- The two seam tests fail because `HEAD` never calls `beforeMove` and lands. The close test fails because `HEAD` never
  calls `closeChecked`: the land succeeds with `closed: { sha: … }`.
- The conflict without an uncommitted file fails because `git merge` leaves `UU README.md` / `AA notes.txt`, staged
  conflict entries and `MERGE_HEAD`. Beside an uncommitted file it fails because git's words do not name `conflicts in
  README.md, notes.txt`.
- The board tests fail because HEAD is the job's own commit, `closed.sha` is null, and `ticket check` exits 1.
- The BOARD_IN_JOB test fails because the commands run and write.

These tests failed at `HEAD` too, but are outside the AC-6 list (run with `--test-name-pattern` before the change):

- `test/platform/requirements.test.ts` and `test/cli/init.test.ts`: the probe found no failure, and init passed.
- `test/project/git.test.ts`: `SyntaxError: The requested module '../../src/project/git.ts' does not provide an export
  named 'mergeTree'`.

The content-merge test and the extended fast-forward test pass at `HEAD` as well: `git merge` already merged hunks
apart. They pin that behaviour against a temporary-index merge (Decision (1)).

### F1: the test that failed on the round-1 tree

The test was written first and run on the round-1 tree (the working tree before the F1 change):
`node --test --test-name-pattern="ignored file" test/cli/land-refusals.test.ts` → exit 1, tests 1, pass 0, fail 1:

```
✖ UNCOMMITTED_OVERLAP: land of a branch that commits a path the checkout holds as an ignored file exits 1, names the file, keeps it, and leaves HEAD, the index and the checkout as they were
  AssertionError [ERR_ASSERTION]: the uncommitted files of /tmp/limen-plant-SL1c6I/repo on the paths the merge changes (build/out.txt) changed since the command checked it, so it wrote nothing; run it again
  {"class":"transient","code":"STATE_CHANGED","next":"limen land 2026-12-08-f001-the-demo-plant-has-worker-r-969654a7"}
  + actual - expected
    [
  +   3,
  -   1,
      {
  +     class: 'transient',
  +     code: 'STATE_CHANGED',
  -     class: 'refused',
  -     code: 'UNCOMMITTED_OVERLAP',
        next: 'limen land 2026-12-08-f001-the-demo-plant-has-worker-r-969654a7'
      },
```

This is the expected reason: validate passed, and `moveMain`'s `uncommitted` callback ended the land in STATE_CHANGED.
The other asserted values were already equal (the snapshot, the index, the file kept, no marker). After the change,
the same command exits 0: tests 1, pass 1. At `HEAD` the test fails as well (the main session's `fails-before.mjs`
run above): `git merge` overwrote the ignored file, and that land exited 0.

## Deviations from the ticket

1. `LandInjection` also gains `closeChecked`, which runs after the close's checks and before its lock. Without it, the
   Change 1 test "a close whose held facts change before its lock" could only be timed against the lock, and that test
   would be flaky (z. 17). It is a test seam as `checked` is, and no setting reads it (T-03).
2. The STATE_CHANGED of the close's re-read names what changed as the close's held facts (`the active tickets <codes>
   or HEAD of <root>`). The runner's `stateChanged` carries its `what` only inside its message, which ends "so it wrote
   nothing; run it again", and parsing that message, or changing `src/operation.ts`, was outside Change 4. A refusal of
   the close's validate gives its own words.
3. `test/cli/land.test.ts` loses the test "a commit made on the target between land's read of HEAD and its merge is not
   covered by the land's marker" and its git shim on `git merge`. The shim can no longer fire, since no land runs `git
   merge`, and `mergedFrom`, whose result the test read, is removed by Change 3. The `beforeMove` test in
   `test/job/landing.test.ts` covers the same window more strictly: STATE_CHANGED, with nothing merged.
4. The header comment of `src/project/main-move.ts` adds land to the movers of `main`. Only words change there; Change 8
   names the changed modules' headers, and this module's list of movers would otherwise be wrong.
5. `docs/seat/README.md` names no git version, so it is unchanged.
6. F1: Decisions (6) does not name `docs/commands.md`. Without a change, its UNCOMMITTED_OVERLAP item ("a file the
   merge would change with uncommitted edits") would leave out the ignored file that land now refuses, so only those
   words change (Change 8, T-09).
7. F1: when git cannot list the files, `uncommittedOnMove` returns `undefined`. Decisions (6) does not say what that
   means in validate. It is GIT_FAILED (environment, exit 4) with the land in `next`, as `limen replay` treats the same
   `undefined` (`refuseOverlap`, `src/project/replaying.ts`). A refusal (exit 1) would be wrong, since no check failed.

## Unmeasured

- Whether the agents' git on the seat passes the new probe (`merge-tree --write-tree`): unmeasured here, and no M-NN
  applies. The ticket's Migration relies on seat step 6.7, whose check is git 2.46 or later.

## Open points

- The ignored-file case of round 1 is fixed by F1 (see above), so it is no longer open.
- F1, guessed (from git's documented rename handling, not run): validate lists the files on `mergePaths`, the paths
  the branch changed since the merge base, without renames. `moveMain` lists them on `changedPaths(before, to)`, the
  paths between the target's HEAD and the merge commit. The two sets are equal for a fast-forward. For a merge commit,
  the second set can be larger when ort follows a rename made on the target's side. Example: the target renamed `a` to
  `b` and the branch changed `a`, so the merge changes `b`. If `b` holds uncommitted work, validate passes and the move
  ends the land in STATE_CHANGED that names `b`. To list the merge commit's own paths, validate would have to build the
  merge, and `merge-tree --write-tree` writes git objects. I read Decisions (6)'s "among the paths its merge changes"
  as land's existing `mergePaths`, so I left this as it is. Before R-187, `git merge` refused such a land in the
  checkout.
- When a land's checkout cannot follow the move (CHECKOUT_BEHIND), the merge is recorded and `next` is the same land,
  as the ticket's Risk says. The close of the run again commits through a temporary index, so it does not revert the
  move, but the paths the read-tree left behind stay until git's two commands in the message are run.
- Review round 2 notes (`review.md`, round 2), each for the ticket that next rewrites that part (D-092):
  - (observed in code, not run) a land that closes nothing, whose branch adds a ticket, beside an uncommitted edit of
    `spec/build.md` merges, then its board commit's validate refuses with TICKETS_UNCOMMITTED, which
    `afterMergeFailure` gives as STATE_CHANGED (exit 3) with the refusal's own fix and "then run limen land <id>"; no
    check before the merge reads that edit for such a land, so a refusal before the merge, or the refusal's own class
    after it, would be truer (`src/job/landing.ts`, `closeNothing`, `afterMergeFailure`).
  - (observed) CHECKOUT_BEHIND says "main of <root> moved" also when land's target is another checked-out branch
    (`src/project/main-move.ts`, `checkoutNotFollowed`): only words.
  - (observed) `limen migrate` and `limen init` write the board and do not refuse inside a job's scope; Decision (5)
    names six commands, so they stay outside this ticket (T-23).
  - (guessed) a land killed between `moveHead` and `followCommit` leaves HEAD at the merge with the index at `before`'s
    tree and no `merged` step, so its run again refuses with TARGET_STAGED; the hold step's move has the same window
    (`src/project/main-move.ts`).
  - (guessed) a `commit.gpgSign` with no working signer in the account's git config would fail the probe's
    `commit-tree` and name `git merge-tree --write-tree` as missing; land's and the owner step's `commitMergeTree`
    would fail the same way (`src/platform/requirements.ts`).
