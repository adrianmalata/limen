<!-- PL: Wynik R-255 (17.12, przy 4262a308, przebieg nocny D-279): każdy z 48 wpisów `HANDLER_EXCEPTIONS` ma liczbę
handlerów, które zwalnia (47 po 1, `guardedCall` 2), a test nieaktualności porównuje ją w obie strony, więc drugi handler
bez throw w wymienionej funkcji go psuje. `branchTip` daje commit dla kodu 0, `undefined` dla 1 i rzuca GIT_FAILED dla
każdego innego wyniku; `branchLandSync` dostaje porażkę jako wartość (`branchTipOrFailure`), a `qualityWindow` i
`planReplay` sprawdzają `.git` przed gitem. `fileOwners` i `takenState` oddają tylko błędy środowiska i rzucają defekt
dalej; `readOnlyEffect` i `startRound` zostają z powodem. Stan: zamknięty; bramka 4599/4599, fails-before 4 z 202,
recenzja PASS w rundzie 1. -->

# R-255 outcome

## What was done

1. **Counts** (Change 1). `HandlerException` (`test/structure.test.ts`) gains `count`, and each of the 48 entries holds
   the number of throwless handlers the scan finds in its function at `4262a308` (`throwlessSites` with no exceptions,
   filtered by function): 1 for 47 entries, 2 for `guardedCall` of `src/runtime/pi-api.ts`, whose two handlers are the
   synchronous catch and the `.catch(afterRefusal)` of a promise, which its reason covers ("at once or later"). The
   staleness check is now a function, `staleExceptions(files, exceptions)`: an entry fails when its function holds
   another number of such handlers than its count, more or fewer, or none at all (a file that is not there holds
   none), and the failure names `<path>: <function>: count <found>, entry <count>`. The repository test runs it on
   `HANDLER_EXCEPTIONS`, renamed "R-255: each listed handler exception names a function of its file that holds as many
   handlers the scan would count as its count"; a new fixture test runs it on a file with one listed function of one
   handler and one of two.
2. **`branchTip`** (Change 2, `src/project/git.ts`). Exit 0 gives the commit, exit 1 (no such ref) `undefined`, and
   any other result throws `GIT_FAILED` with git's words, as `holdsCommit` does. Its body is `branchTipOrFailure`, which
   gives that `GIT_FAILED` as a value, for the one caller whose doc says it never throws git's failure
   (`branchLandSync`). Every caller is read below (Callers of `branchTip`); two that may run on a workspace with no Git
   now check for `.git` first (`qualityWindow`, `planReplay`), and the docs of `branchLandSync`, `gitMain`,
   `qualityWindow` and `planReplay` say what each reads now.
3. **The four catch-alls** (Change 3, Decision 1). `fileOwners` (`src/runtime/foreign-work.ts`) gives back only a
   system error (`isSystemError`) as `{ kind: "failed" }` and throws any other error on. `takenState`
   (`src/job/read-only.ts`) gives back Limen's error of class `environment` (GIT_FAILED, WORKTREE_MISSING, a git that
   cannot start) and, for any other thrown value, a system error; it throws any other error on, a Limen error of
   another class included. `readOnlyEffect` and `startRound` keep their catch of any error; a comment at each and their
   entries' reasons say why a defect is given back there too (a job's end that a check cannot reject, and a done end
   that is unproven fails the job with the defect's words; the other teams' rounds, and the defect shows in the team's
   round file). The entries of `fileOwners` and `takenState` stay, each with count 1: the narrowed handler still ends
   without a throw for an environment's failure, and their reasons now say that any other error is thrown on.
4. **The comment above `HANDLER_EXCEPTIONS`** (Change 4) says that each entry is final, that its count is the number of
   handlers the scan would count in its function, held both ways by the staleness test, that its reason covers each of
   them, and that R-082 asserts the list as it stands and the rest at zero.

No baseline of R-240 or R-246 moved: `THROWLESS_HANDLERS` stays empty, since `branchTipOrFailure` and the two checks
of `.git` hold no handler, and the two narrowed handlers are still the listed functions' one handler each.

### Callers of `branchTip`

`git grep -n -w branchTip -- src` at `4262a308`: 37 references in 15 files, 22 calls in 18 functions. "Before" is what
a failed read (git's exit 128 or another code but 0 and 1) did; a folder that is not there already threw GIT_FAILED
from the git runner and still does.

| Caller | May meet a path that is no repository? | What a failed read does now |
| --- | --- | --- |
| `src/job/abandoning.ts:120-121` `branchTips` | No: the finished job's repository, a Git repository at its spawn (a workspace spawn requires `--repo`) | Throws GIT_FAILED from validate (exit 4); before, it read as no save and no tip, so abandon refused NO_UNLANDED_WORK or chose a source without the tip |
| `src/job/criteria-runs.ts:111` `dueRun` | No: the job's repository | Throws GIT_FAILED; a missing branch still throws CRITERIA_TIP; the job's end writes either as a side failure, as its doc says |
| `src/job/group-land.ts:175` `finalOf` | No: the final job's repository | Throws GIT_FAILED (exit 4); only a missing branch is GROUP_NO_FINAL "the branch … is gone" |
| `src/job/group-land.ts:207` `shownLandJob` | No: the land job's repository | Throws GIT_FAILED; before, the land job showed with no tip |
| `src/job/land-conditions.ts:108` `branchLandSync` | No: the job's repository; its doc says the statement never throws git's failure | Calls `branchTipOrFailure`: the statement blocks the land with the GIT_FAILED (new test); before, it read as a branch that is gone and the wake stated no land |
| `src/job/landing.ts:430` `mergeChecks` | No: the job's repository | Throws GIT_FAILED from validate (exit 4); before, NOTHING_TO_LAND (exit 1) |
| `src/job/landing.ts:875` `cleanStep` | No: the job's repository, after the merge | Throws GIT_FAILED, which `afterMergeFailure` names with where the land stopped; before, the branch's cleanup was skipped with no word |
| `src/job/migration.ts:639, 645` `abandonEvidence` | Yes, checked first: a repository with no `.git` (or a worktree still there) gives no evidence before any git call | Throws GIT_FAILED and ends `limen migrate` (exit 4); before, no `abandoned` marker was written and nothing was said |
| `src/job/read-only.ts:75` `startState` | No, checked first: a worktree with no `.git` throws WORKTREE_MISSING | Throws GIT_FAILED, which `takenState` gives as the launch end's words or `unproven`; before, `tip: null`, a branch that does not exist, which could hide a move of the branch |
| `src/job/record.ts:1009` `jobWork` | No, checked first: the root with a `.git` entry, or a workspace's repositories git names as tops; `listWorktrees` (requireGit) runs first on the same repository | Throws inside `bestEffortSync` of `recordlessWork`, so the damaged record's step names git's words ("git's worktree list could not be read, …: <words>"); before, the branch dropped from the step with no word (R-251 review round 1 note 3) |
| `src/project/git.ts:874` `moveBranch` | No: after a failed `update-ref` in the same repository | Throws GIT_FAILED with rev-parse's words; before, `undefined !== from` returned false, which reads as a compare-and-swap another writer won |
| `src/project/owner-view.ts:148` `gitMain` | Yes, checked first: a root with no `.git` gives undefined | Throws GIT_FAILED inside `readPart("Done")`, which prints `Done: unknown (GIT_FAILED: …)`, as its doc names; before, a Done label with no publication count |
| `src/project/project-wake.ts:307` `holdHeader` | No: a hold wake exists only for a Git project, and `holdsCommit` right after it already throws | Throws, and the hook's `bestEffortSync` names "the hold wake in <folder> does not read: <words>"; before, "the branch is gone" |
| `src/project/quality-window.ts:51` `qualityWindow` | Yes: `limen spawn quality --repo` in a workspace, and the sweep's quality step on a workspace project; now checked first, so no `.git` gives an empty window as before | Throws GIT_FAILED: `dueQualityWindow` gives it as no header (its doc), the sweep's quality step names it with the project's failures (its doc), `spawn quality` ends with exit 4; before, an empty window (NOTHING_LANDED, exit 1) |
| `src/project/replaying.ts:128` `planReplay` | Yes: its root comes from `limenRoot`, which gives a workspace; now checked first, so no `.git` refuses HELD_BRANCH_MISSING as before | Throws GIT_FAILED (exit 4); before, HELD_BRANCH_MISSING (exit 1) |
| `src/runtime/hold-step.ts:60, 62, 77` `holdStep` and `:177` `keepOnBranch` | No: `holdsCommit`, which throws on a failed read, runs first on the same root | Throws, which the sweep names with the project's other failures (the step's doc); before, a failed read of `main` read as a held commit off `main`, and of the held branch as none, so `createBranchOnce` would run |
| `src/runtime/owner-step.ts:106` `due` | No: records exist only beside a Git project's copy, and `holdsCommit` follows | Throws, as the step's doc says; before, `main` read as absent, so every record read as due |

## Fails before

The main session's run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-255.fails` → exit 0. It copied the five new and changed test files over HEAD `4262a308`
and ran them there: tests 202, pass 198, fail 4, the four named in the implementer's runs below:

```
✖ land's sync statement for the wake blocks the land with GIT_FAILED when git cannot read the branch's tip, and does not throw it
✖ recordStartState throws a defect of the start state's read on, a TypeError of lstat, rather than giving it back as the words of a launch end
✖ branchTip gives a branch's commit, undefined for a branch the repository lacks, and GIT_FAILED for a folder that is no repository
✖ fileOwners throws a defect of its read on, a TypeError of lstat, rather than giving it back as a reading that failed
```

`test/structure.test.ts` passes in that copy, since `staleExceptions` lives in the test file (D-276 (4)); its failure
before the change is the implementer's in-tree run, the first item below.

The implementer's runs: each is from the repository root, with the test written first and `src/` still at `4262a308`;
`node --test` used the default `TMPDIR`, and no test failed for want of a private one.

- Change 1, in-tree only (D-276 (4)): the fixture test was first run against `staleExceptions` written with the start
  commit's rule (an entry is stale only when its function has no counted site).
  `node --test --test-name-pattern="staleness check of the handler exceptions|R-240 Decision 1: each listed handler"
  test/structure.test.ts` → exit 1, tests 2, pass 1, fail 1:

  ```
  ✖ the staleness check of the handler exceptions fails an entry whose function holds another number of throwless handlers than its count, a second one or one fewer
    + []
    - [ 'src/a.ts: two: count 2, entry 1', 'src/a.ts: one: count 1, entry 2' ]
  ```

  The function lives in the test file, so `fails-before.mjs`, which copies the new `test/structure.test.ts` over HEAD,
  sees it pass there.
- Change 2, `node --test --test-name-pattern="branchTip gives" test/project/git.test.ts` → exit 1, tests 1, fail 1: the
  commit and `undefined` for a missing branch passed; the folder that is no repository gave `undefined`.

  ```
  ✖ branchTip gives a branch's commit, undefined for a branch the repository lacks, and GIT_FAILED for a folder that is no repository
    AssertionError [ERR_ASSERTION]: Missing expected exception.
  ```

- Change 2, the caller `branchLandSync`, `node --test --test-name-pattern="blocks the land with GIT_FAILED when git
  cannot read" test/job/land-conditions.test.ts` → exit 1, tests 1, fail 1 (the repository's `.git` removed after the
  record is written):

  ```
  ✖ land's sync statement for the wake blocks the land with GIT_FAILED when git cannot read the branch's tip, and does not throw it
    + [ undefined, undefined, undefined ]
    - [ '2026-12-07-work-1a2b3c4d', 'environment', 'GIT_FAILED' ]
  ```

- Change 3, `node --test --test-name-pattern="fileOwners throws a defect" test/runtime/foreign-work.test.ts` → exit 1,
  tests 1, fail 1: the `TypeError` of the stubbed `lstatSync` came back as `{ kind: "failed" }`.

  ```
  ✖ fileOwners throws a defect of its read on, a TypeError of lstat, rather than giving it back as a reading that failed
    AssertionError [ERR_ASSERTION]: Missing expected exception (TypeError).
  ```

- Change 3, `node --test --test-name-pattern="recordStartState throws a defect" test/job/read-only.test.ts` → exit 1,
  tests 1, fail 1: the `TypeError` came back as the words of a launch end.

  ```
  ✖ recordStartState throws a defect of the start state's read on, a TypeError of lstat, rather than giving it back as the words of a launch end
    AssertionError [ERR_ASSERTION]: Missing expected rejection (TypeError).
  ```

At HEAD with the new test files copied over, `fails-before.mjs` should see the last four fail as above, and every
other test of the five files pass, `test/structure.test.ts` whole included (its counts hold at `4262a308` too).

## Proof

Each command once, from the repository root, after the change. The full gate and `fails-before.mjs` are the main
session's (D-161 (a)).

| Command | Exit | Count |
| --- | --- | --- |
| `node --test test/structure.test.ts test/project/git.test.ts test/runtime/foreign-work.test.ts test/job/read-only.test.ts test/job/group-rounds.test.ts` (AC-1) | 0 | tests 183, pass 183, fail 0 |
| `npx tsc --noEmit` (AC-2) | 0 | — |
| `npx biome check --error-on-warnings src test` (AC-3) | 0 | 436 files checked (a first run asked one format change in the new fixture test, made) |
| `node --test test/job/land-conditions.test.ts test/job/migration.test.ts test/project/owner-view.test.ts test/runtime/quality-step.test.ts test/project/project-wake.test.ts test/runtime/hold-step.test.ts test/runtime/owner-step.test.ts test/job/record.test.ts test/job/criteria-runs.test.ts test/job/listing.test.ts test/job/wake-text.test.ts test/job/landing.test.ts` (callers) | 0 | tests 282, pass 282, fail 0 |
| `node --test test/cli/abandon.test.ts test/cli/land.test.ts test/cli/replay.test.ts test/cli/migrate.test.ts test/cli/workspace.test.ts test/cli/show.test.ts test/cli/status.test.ts` (callers' commands) | 0 | tests 327, pass 327, fail 0 |
| `node --test test/cli/group.test.ts test/cli/seat-sweep.test.ts test/cli/spawn.test.ts test/job/group-control.test.ts test/hook/wake.test.ts` (callers' commands) | 0 | tests 420, suites 3, pass 420, fail 0 |
| `node adrian-rebuild/tools/check.mjs` (after this file) | 0 | 0 errors, PL summaries 1075 files |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files checked |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-255.gate` (the main session's gate) | 0 | tests 4599, pass 4599; tools 872, pass 872 |
| `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-255.fails` (the main session's) | 0 | 4 of 202 fail at `4262a308` (`## Fails before`) |

Review: round 1 PASS with five notes, none blocking (`review.md`); note 2 fixed here in the callers table.

AC-1's run includes T-01's ratchet of throwless handlers (equal to its empty baseline), T-31's scan of real waiting,
T-29's one identifier per test name and T-30's comment scan, each green. No test of this ticket sleeps, retries or
waits for a time re-check: the two rethrow tests stub `lstatSync` for one path and restore it in `finally`.

AC-4 (judgment), the facts for it: every entry's count is the scan's (the repository test above fails on any
difference); `guardedCall` is the one entry whose count is above 1, and its reason covers both handlers; no caller of
`branchTip` reads a failed read as no branch (the table above); the two narrowed functions rethrow a `TypeError`
(tests above), and the two kept ones say why in their reasons and in a comment at each catch.

## Deviations

1. A new export `branchTipOrFailure` in `src/project/git.ts` (the form of `worktreeChangesOrFailure`), and a test of
   `branchLandSync` in `test/job/land-conditions.test.ts`, a file AC-1 does not name. `branchLandSync`'s doc says the
   statement never throws git's failure, so it needs the failure as a value; a catch there would be a new throwless
   handler outside the list, which this ticket makes final.
2. `takenState` gives back Limen's error of class `environment`, not only GIT_FAILED as "Limen's own git failure" reads:
   `startState` throws WORKTREE_MISSING for a worktree that is missing or no checkout, and the git runner MISSING_TOOL
   for a git that cannot start, both the environment's and both read today as the launch end's words. A Limen error of
   another class is rethrown, though `isSystemError` would take it (its code has no `ERR_` prefix).
3. The repository test of the exception list is renamed from "R-240 Decision 1: … holds a handler the scan would count"
   to "R-255: … holds as many handlers the scan would count as its count", since it now checks the count.
4. A comment at the catch of `readOnlyEffect` and of `startRound` says why a defect is given back there; the ticket asks
   it of their entries' reasons, which say it too.
5. `headRef` is not among the functions that end `result.status === 0 ? … : undefined` at `4262a308`: it already throws
   GIT_FAILED for any exit but 0 and 1. Open point 1 lists it with that fact.

## Unmeasured

None: every change of this ticket is a code path a test above drives; none waits on the seat for a measurement.

## Open points

1. The other functions of `src/project/git.ts` named by Change 2, unchanged, with what a failed read means for each one's
   callers:
   - `gitCommonDir` (`rev-parse --git-common-dir`, undefined on any failure): `primaryCheckoutOf`
     (`src/picture/primary-checkout.ts`) already reads undefined as GIT_FAILED after `repoRoot` succeeded;
     `pictureSources` (`src/picture/picture-check.ts`) compares two reads, so a failed read of both takes the checkout's
     own root, after `repoRoot` of both succeeded; `mainGuardState` (`src/project/main-guard.ts`) reads a hooks folder
     inside the tree as `foreign` when the read fails, so the guard is refused, not written over another file;
     `primaryCheckout` (`src/project/summary.ts`) reads a failed read as "not a linked worktree", so `limen status` in a
     job worktree whose read failed reads the worktree's folder as the project (a misread, with no word).
   - `mergeBase` (`git merge-base`, exit 1 for no common ancestor): `branchChange` (`src/job/spec-only.ts`) reads a
     failed read as no change, so the change counts as touching more than `spec/`: the gate runs and the review is due,
     the side its doc and R-157 Decision (6) choose; the failure itself is named nowhere.
   - `headRef`: already tells a detached HEAD (exit 1) from a failed read (GIT_FAILED); nothing open.
   - `firstParent` (`rev-parse --verify --quiet <commit>^1`): `finishCheckout` (`src/job/landing.ts:775`) reads a failed
     read as a root commit and returns, so a land run again does not bring the checkout to its closing commit and says
     nothing (a misread, with no word).
   - `commitDiffstat` (`git diff --stat`): `jobDiffstat` (`src/job/listing.ts:239`) shows the line `landed in <sha> at
     <time>` for any failure, by design for a commit the repository no longer holds (z. 12), and so also for a git that
     failed for another reason, with no word of it.
2. The git runner's own throw for a repository folder that is not there (`git cannot run in …: the folder does not
   exist`) still escapes `branchLandSync`, as it did before this ticket: a record whose repository folder is gone makes
   the statement throw GIT_FAILED rather than block or read as no land.
3. `recordlessWork`'s line "git's worktree list could not be read, …: <words>" (`src/job/record.ts`) now also stands
   for a failed read of the job's branch; git's own words after the colon name which read failed. The line stays as it
   is, since `test/job/record.test.ts` asserts it.
4. CRITERIA_TIP's words "the tip of branch … could not be read" (`src/job/criteria-runs.ts`) now arise only for a
   missing branch; a failed read throws GIT_FAILED with git's words. No test or doc names the code.
5. A narrowed catch that met a non-system error in a path no test drives now ends its command or the job with exit 5
   (internal) instead of a value: the seat sweep's foreign-work reading (`fileOwners`) and a read-only job's start
   (`takenState`, which ends the job failed, kind internal, through `internalRun`). This is T-01's intent (Risk).
