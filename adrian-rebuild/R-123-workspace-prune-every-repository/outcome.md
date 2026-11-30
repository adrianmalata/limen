<!-- PL: Wynik R-123 (noc 30.11/1.12, przy `a7a2e73`): dzienny prune projektu typu workspace przed pierwszym
przebiegiem listuje niezarejestrowane foldery korzeni worktree wszystkich repozytoriów (`projectUnregistered`), a
czytnik niewylądowanej pracy każdego przebiegu bierze za „brak checkoutu” `GIT_FAILED` folderu z sumy tej listy i
własnej listy przebiegu; przebieg nadal decyduje tylko o swoich kandydatach. Bramka sesji głównej 1654/1654,
`fails-before.mjs` exit 0 (nowy test pada na HEAD z `GIT_FAILED`), recenzja PASS w jednej rundzie. -->

# R-123 outcome

## Done

1. `src/runtime/pruning.ts` (Change 1):
   - New `projectUnregistered(repositories)`: for each repository of the prune, the same listing as a pass makes
     (`removalCandidates` on the repository and its worktree root), keeping the real paths that Git does not register.
     `pruneFinishedWorktrees` calls it once, after `archiveUnstarted` and before the first pass, and hands the set to
     every pass.
   - New `unregisteredIn(candidates)`: the paths of one listing that Git does not register, used by both listings.
   - `pruneRepositoryWorktrees` takes the set as a fourth parameter. It still lists its own repository before the
     worktree lock (`listed`), and under the lock it reads the unlanded work with the union of the set and
     `unregisteredIn(listed.candidates)`. `PrunePass`, `prunePass` and `keptCandidates` are unchanged, so a pass decides,
     removes and moves only over its own listing's candidates (facts 2 and 6).
   - `unlandedWorktrees(root, unregistered)` and `unregisteredChanges(unregistered)` take a `ReadonlySet<string>`
     instead of the pass's candidate map; the reader returns no checkout for a `GIT_FAILED` only when the folder's real
     path is in the set (`unregistered.has(path)` instead of `candidates.get(path) === false`), and throws every other
     error as before. Their doc comments now name the folders Git does not register in the worktree root of any
     repository of the project, with D-162; the doc comments of `pruneFinishedWorktrees` and
     `pruneRepositoryWorktrees` say when the set is listed and that the pass decides only over its own candidates.
2. `test/runtime/pruning.test.ts` (Change 2): new test "in a workspace, prune moves a folder of one repository's
   worktree root that a finished job's record names and whose .git names a gitdir that is gone, also when another
   repository's pass runs first". It makes a workspace below the plant's parent with the child repositories `a` and `b`
   (`repository` from `test/plant.ts`, as `test/cli/status.test.ts:326` does), and writes the records directly, as
   R-119's tests do: a `done` job `2026-11-30-first-1a2b3c4d` of `a` with no worktree, and a `done` job
   `2026-11-30-second-5e6f7a8b` of `b` whose record names `.b-limen-worktrees/recorded`, which holds a `.git` file
   naming a gitdir of `b` that is gone and a note. The job folders sort `first` before `second`, and the passes follow
   the sorted job folders (fact 1), so the pass of `a` runs first. One `pruneFinishedWorktrees(workspace)` must not
   reject, the folder must be gone, and it must be in `.limen/archive/unregistered/` byte for byte, the only path
   removed. The helper `staleGitFile` now takes the repository's path instead of the plant, so the folder of `b` names
   a gitdir of `b`; its three earlier callers pass `p.root`, which writes the same file as before.
3. `docs/commands.md` (Change 3), the prune's bullet: "The same holds when a finished job's record still names the
   folder as its worktree (in a workspace, a folder of any of its repositories): …". The bullet did not say it before.

## Proof

All commands run from the repository root on the final tree, at `HEAD` `a7a2e73`. As D-161 (a) says, the implementer
ran the tests of its scope, the type check, `check.mjs` and Biome; the gate (AC-3) and `fails-before.mjs` (AC-2) are
the main session's runs.

- `node --test test/runtime/pruning.test.ts` (AC-1): exit 0; tests 20, pass 20, fail 0, cancelled 0, skipped 0 (19
  before the ticket, plus the new test).
- `node --test test/cli/sweep.test.ts test/s9-housekeeping.test.ts` (the seat sweep's daily prune, the one caller of
  `pruneFinishedWorktrees`): exit 0; tests 52, pass 52, fail 0.
- `node --test test/structure.test.ts` (the scans over the changed module: names, casts, writes, imports): exit 0;
  tests 72, pass 72, fail 0.
- `node --test test/help.test.ts` (the staleness tests of `docs/commands.md`): exit 0; tests 13, pass 13, fail 0.
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings .` (AC-4): exit 0 (314 files). The first run asked for one record literal of
  the new test on several lines; `npx biome format --write test/runtime/pruning.test.ts` did that.
- `node adrian-rebuild/tools/check.mjs` (AC-4): exit 0 ("0 errors").
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-123.gate` (AC-3, the main session): exit 0;
  tests 1654, pass 1654, fail 0 (392.8 s).
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-123.fails
  test/runtime/pruning.test.ts` (AC-2, the main session): exit 0 (`## Fails before`).
- AC-5 (judgment), for the reviewer: a pass's removals and moves come only from `prunePass` over `pass.candidates`,
  its own listing (`pruneRepositoryWorktrees`), as at `HEAD`; the set reaches only the reader of the unlanded work. The
  reader returns no checkout only for a `LimenError` with code `GIT_FAILED` whose real path is in the union of the
  listings' unregistered folders, and throws every other error; a registered candidate whose status fails still ends
  the prune in `candidateChanges` (the test "a registered worktree whose .git names a gitdir that is gone fails the
  prune with GIT_FAILED, …" passes).

## Fails before

The implementer's run, with the new test and the helper change in the working tree and `src/runtime/pruning.ts` as at
`HEAD`: `node --test --test-name-pattern="in a workspace, prune moves" test/runtime/pruning.test.ts` → exit 1; tests 1,
pass 0, fail 1. The prune rejected in the pass of `a`, from its read of the unlanded work, with `GIT_FAILED` for `b`'s
job and folder:

```
✖ in a workspace, prune moves a folder of one repository's worktree root that a finished job's record names and whose .git names a gitdir that is gone, also when another repository's pass runs first (417.680061ms)
  Error [LimenError]: the worktree /tmp/limen-plant-zSL3c7/workspace/.b-limen-worktrees/recorded of job 2026-11-30-second-5e6f7a8b cannot be read: fatal: gitfile does not point to a valid repository: /tmp/limen-plant-zSL3c7/workspace/.b-limen-worktrees/recorded/.git
      at environmentError (file:///…/src/outcome.ts:137:9)
      at worktreeChanges (file:///…/src/project/git.ts:377:8)
      at file:///…/src/runtime/pruning.ts:664:11
      at standingsOf (file:///…/src/job/unlanded.ts:244:43)
      at async unlandedWork (file:///…/src/job/unlanded.ts:127:20)
      at async unlandedWorktrees (file:///…/src/runtime/pruning.ts:647:21)
      at async file:///…/src/runtime/pruning.ts:483:20
      at async lockedAt (file:///…/src/lock.ts:204:11)
      at async pruneRepositoryWorktrees (file:///…/src/runtime/pruning.ts:481:17)
      at async pruneFinishedWorktrees (file:///…/src/runtime/pruning.ts:134:18) {
    class: 'environment',
    code: 'GIT_FAILED',
    next: null
  }
```

After the change the same command exits 0 (tests 1, pass 1).

The main session's run (AC-2): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-123.fails test/runtime/pruning.test.ts` → exit 0. It ran `test/runtime/pruning.test.ts`
against `HEAD`'s code: exit 1; tests 20, pass 19, fail 1. From that file:

```
test at test/runtime/pruning.test.ts:404:1
✖ in a workspace, prune moves a folder of one repository's worktree root that a finished job's record names and whose .git names a gitdir that is gone, also when another repository's pass runs first (428.030042ms)
  Error [LimenError]: the worktree …/workspace/.b-limen-worktrees/recorded of job 2026-11-30-second-5e6f7a8b cannot be read: fatal: gitfile does not point to a valid repository: …/workspace/.b-limen-worktrees/recorded/.git
    code: 'GIT_FAILED',
fails-before: test/runtime/pruning.test.ts fail at HEAD (exit 1)
fails-before: exit 0
```

## Deviations from the ticket

1. `staleGitFile` in `test/runtime/pruning.test.ts` takes a repository's path instead of the plant (Done, item 2), so
   the new test's folder names a gitdir of `b`, not of the plant's own repository; the three earlier tests write the
   same `.git` file as before. The file is in Change 2's scope; the ticket does not name the helper.
2. Details the ticket left open: the names `projectUnregistered` and `unregisteredIn`; the set is a `ReadonlySet` of
   real paths, as `removalCandidates` keys them; the new test asserts the moved folder, its archive folder and its
   bytes, not its line, which R-119's test already covers, so its result does not depend on Git's wording (T-29).

## Unmeasured

- `unmeasured` (`plan.md` → `## Measurement`: M-10, the gate's time, as R-119; no M-NN covers the prune itself): on
  the seat, a workspace project whose daily prune fails with `GIT_FAILED` for such a folder of a later repository
  succeeds at the first daily prune after the deployment. No workspace project with such a folder is known on the
  seat.

## Open points

1. Each prune now lists every repository twice: once before the first pass and once in each pass, under the ticket's
   Decision 1; a project with one repository also pays the second `git worktree list` and the second read of its
   worktree root. The reads of the unlanded work stay one per pass (Out of scope).
2. Because the first listing runs before every pass, a repository whose `git worktree list` fails now ends the prune
   before the first pass, so the passes of the repositories before it remove nothing that day; at `HEAD` those passes
   ran and the failing repository's pass then ended the step. Either way the step fails with the same error, writes no
   stamp and runs again the next minute.
