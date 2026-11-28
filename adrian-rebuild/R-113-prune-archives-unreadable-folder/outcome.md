<!-- PL: Wynik R-113 (28.11, przy `73b3f08`, po rundach poprawek 1 i 2): dzienny prune przenosi
folder katalogu worktree, którego Git nie rejestruje, a którego `git status` pada z `GIT_FAILED`, w całości do
`.limen/archive/unregistered/`; linia niesie powód R-104 i `; Git cannot read it: ` z całym komunikatem błędu,
escapowanym, a zarejestrowany worktree z tym samym błędem nadal kończy krok z `GIT_FAILED`. W pierwszej rundzie poprawek
test przeniesienia dostał tabulator w nazwie folderu i porównuje całą linię, więc dowodzi escapowania części Gita (F1),
a ostatnie zdanie `docs/jobs.md:139` mówi o zarejestrowanym worktree i o przeniesieniu (F2). W drugiej rundzie (G1) test
bierze komunikat błędu z samego `worktreeChanges` zamiast kopiować jego brzmienie, więc przeredagowany komunikat nie psuje
żadnego testu prune'a. Bramka głównej sesji 1589/1589, check.mjs i Biome czyste; recenzja PASS w trzech rundach;
stan: zamknięty. -->

# R-113 outcome

## Done

1. `src/runtime/pruning.ts` (Change 1):
   - New `candidateChanges(pass, path, registered)` (`:619`): it calls `worktreeChanges` and catches only a
     `LimenError` with the code `GIT_FAILED` for a candidate Git does not register (`registered` false), which it
     returns; every other error, and every error for a registered worktree, is thrown again, as at `HEAD`. The message
     is not read or parsed (T-01). The catch is `catch (error)` with an explicit condition, not `catch {`, so the T-01
     ratchet of `test/structure.test.ts` does not change.
   - `keptCandidates` (`:590`) now returns `CandidateReads` (`:580`): `keep`, as before, and `unreadable`, the message of
     that `GIT_FAILED` by path. A candidate in `unreadable` is not kept, and `unsavedNested` is not run for it (it runs
     only when the status read gave an empty list, as at `HEAD`).
   - `prunePass` (`:517`) moves such a folder through `archiveUnregistered`, as every folder Git does not register.
     Its reason comes from the new `unregisteredReason(owner, failure)` (`:566`): the reason of the job whose record
     names the folder, else `UNREGISTERED`, followed by `; Git cannot read it: ` and the error's message whole, escaped
     with `shownField` (z. 15). With no failure the reason is the same as at `HEAD`.
   - The comments of `prunePass`, `keptCandidates`, `candidateChanges` and `unregisteredReason` say this and cite D-139.
     `LimenError` is imported from `src/outcome.ts`.
2. `test/runtime/pruning.test.ts` (Change 2):
   - The test of R-104 Decision 9 became "prune moves a folder of the worktree root whose .git names a gitdir that is
     gone into the project's archive, every file byte for byte, with Git's failure escaped on its line, once" (`:266`).
     The folder's name holds a tab (`stale<TAB>folder`). Before the prune, two helpers read the folder. The helper
     `statusFailure` (`:239`) runs `git status --porcelain` there and gives Git's words when that fails with a message
     other than `not a git repository`. The helper `statusReadFailure` (`:250`, fix round 2, G1) calls `worktreeChanges`
     on the folder with no job, as the prune reads a folder that no job's record names. It gives the message of the
     `GIT_FAILED` `LimenError` that the read throws, caught only with that code (any other error is thrown again), or
     undefined when the read does not fail. The test uses `prunedTwice` and compares in one `deepEqual`: the folder is
     gone; it went to `.limen/archive/unregistered/`; the archive holds every file byte for byte (`.git` and
     `notes.txt`); a second prune moves nothing; the one line, whole; Git's words hold the raw tab; and no line holds a
     raw control character (`/\p{Cc}/u`). With that message, the line is `archived <folder> to <target> (job none): the
     directory is not a registered Git worktree; Git cannot read it: ` followed by `shownField` of the message, the
     folder and the target escaped as `pruneLine` shows them. The test does not repeat the wording of `worktreeChanges`
     (`src/project/git.ts:377`), so a reworded message fails no prune test (T-29). Without the message (a Git that says
     `not a git repository`), the line is the plain R-104 line. The comment above the test cites D-139 and A-093 and
     says why the name holds a tab (z. 15); the comment of `statusReadFailure` cites D-139 and T-29.
   - New guard (`:297`), "a registered worktree whose .git names a gitdir that is gone fails the prune with GIT_FAILED,
     the message names the worktree, and the worktree stays byte for byte". It makes a registered worktree with
     `git worktree add --detach` in the worktree root (no job record), writes a `.git` file there that names a gitdir
     that is gone, and adds `notes.txt`. The helper `staleGitFile` (`:231`) writes that `.git` file for both tests.
   - The orphan test (`:407`, formerly `:339-349`) is unchanged.
3. `docs/commands.md:313` (Change 3): after the sentence on folders Git does not register, the prune's bullet says such
   a folder moves also when Git cannot read its status (as a `.git` file that names a gitdir that is gone). It says
   that the reason is then followed by `; Git cannot read it: ` and Git's failure, escaped as the paths are, and that a
   registered worktree whose status Git cannot read still fails the step with `GIT_FAILED`, naming the worktree, and
   stays.
4. `docs/jobs.md:139` (Decision 4, F2): the last sentence says that `limen seat sweep` (its daily prune) exits 4 with
   `GIT_FAILED` for a registered worktree whose `git status` fails, and that the daily prune moves a folder of the
   worktree root that Git does not register into `.limen/archive/unregistered/` instead, with Git's failure on its
   line, linking [Seat sweep](commands.md#seat-sweep).

On this machine Git reads such a `.git` file with the new wording: `fatal: gitfile does not point to a valid
repository: <path>/.git`, and it prints the path's tab raw (see `## Fails before` and `## Escape proof`). So the move
test checks the Git part and its escape here.

## Fix round 1 (review round 1, `ticket.md` → Decision 4)

- F1: the move test was changed as item 2 says. Before, it replaced a line that started with the Git part and
  `includes` `shownField(words)` with a marker; with no control character in the path, `shownField(words) === words`,
  so the escape was not proven (review note 2). Now the folder's name holds a tab, the test asserts that Git's words
  hold it raw, and it compares the whole line. How the escape was shown to matter: `unregisteredReason` was edited by
  hand to `${reason}; Git cannot read it: ${failure}` (no `shownField`), the move test was run, and it failed on the
  line (`## Escape proof`); then the edit was undone (the line is again `${shownField(failure)}`, as in round 1), and
  the test file passed 16/16. `src/runtime/pruning.ts` is the same as after round 1.
- F2: item 4. `docs/jobs.md` was not changed in round 1 (round 1's Open point 1).
- Nothing else changed: `src/runtime/pruning.ts` and `docs/commands.md` are as review round 1 saw them.

## Fix round 2 (review round 2, `ticket.md` → Decision 5)

- G1: only `test/runtime/pruning.test.ts` changed. It imports `worktreeChanges` from `src/project/git.ts`, and the new
  helper `statusReadFailure` (`:250`) reads the message as `## Done` item 2 says. The expected line's Git part is
  `shownField` of that message, and the line has a Git part exactly when that message exists. The line that copied the
  wording (formerly `:258`, `the worktree ${stale} of job none cannot be read: ${words}`) is gone. The rest of F1 stays:
  the tab in the folder's name, `statusFailure` and the check that Git's words hold the raw tab, the whole line, and no
  raw control character.
- How G1 was shown to matter (`## Reword proof`): the message at `src/project/git.ts:377` was reworded by hand,
  keeping the path. With the round-1 test, the move test failed on the copied wording alone. With G1, the whole file
  passed 16/16 with the same reword. Then the edit was undone, and `git status --short` lists no change in
  `src/project/git.ts`.
- The escape check of F1 was run again on the G1 test (`## Escape proof`): with `shownField` taken out of
  `unregisteredReason`, the move test fails on the line and on the raw-control check; then the edit was undone, and
  `git diff -- src/runtime/pruning.ts` shows the line again as `${shownField(failure)}`.
- The move test's name is unchanged; its line moved from `:248` to `:266` (the new import and the helper come before
  it). The main session's `fails-before.mjs` run after this round (`## Fails before`) fails that test at `:266`, for
  the same reason (the prune throws `GIT_FAILED` from `keptCandidates`).
- Nothing else changed: `src/runtime/pruning.ts`, `docs/commands.md` and `docs/jobs.md` are as review round 2 saw
  them.

## Proof

All commands run from the repository root at `73b3f08`, with the change in the working tree, after fix round 2.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/runtime/pruning.test.ts` (AC-1) | 0 | 16/16 |
| `node --test test/cli/sweep.test.ts` (AC-2) | 0 | 44/44 |
| `git grep -c 'D-139' -- src/runtime/pruning.ts test/runtime/pruning.test.ts` (AC-3, as a count) | 0 | 5 and 3 lines |
| `git grep -c 'Git cannot read' -- docs/commands.md` (AC-4, as a count) | 0 | 1 line |
| `node adrian-rebuild/tools/fails-before.mjs test/runtime/pruning.test.ts` (AC-5, the main session, after fix round 2) | 0 | the move test fails at `HEAD` at `:266` (`## Fails before`), 15/16 pass there |
| `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-113.gate` (AC-6, the main session, after fix round 2) | 0 | 1589/1589, fail 0, skipped 0, 450.2 s |
| the same two (the implementer, in fix round 2) | 0 | the same failing test, at `:266`, 15/16 pass at `HEAD`; 1589/1589, 442.4 s |
| the same two (the main session, after fix round 1) | 0 | the same failing test, then at `:248`; 1589/1589, 399.5 s |
| `npx biome check --error-on-warnings .` (AC-7) | 0 | 309 files |
| `node adrian-rebuild/tools/check.mjs` (AC-7) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 36 files |

The gate run of fix round 2: exit 0, `ℹ tests 1589`, `ℹ pass 1589`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0`,
`duration_ms 442378`; both tests of item 2 passed (`R-113.gate:1288-1289`). In fix round 1, the implementer's gate
(1589/1589, 372.7 s) and `fails-before.mjs` (exit 0) exited 0. In round 1, the main session's gate (1589/1589, 356.0 s)
and `fails-before.mjs` (exit 0), and the implementer's two gate runs (1589/1589 each), all exited 0. No test failed in
any run of this ticket, apart from three failures caused on purpose: the move test at `HEAD`, the move test with the
escape removed (`## Escape proof`), and the round-1 move test with the message reworded before G1 (`## Reword proof`).

## Fails before

The main session's run after fix round 2, on the final tree (AC-5), `node adrian-rebuild/tools/fails-before.mjs
test/runtime/pruning.test.ts` → exit 0. The guard passes at `HEAD`, as the ticket expects; the move test fails there
because the prune throws `GIT_FAILED` (Git's `hint:` lines about an embedded repository, from another test's fixture,
the passing tests and the lower stack frames are left out; the gate's cache path is shown as `<cache>`, and the raw tab
in the folder's name as `<TAB>`):

```
fails-before: test/runtime/pruning.test.ts fail at HEAD (exit 1)
ℹ tests 16
ℹ pass 15
ℹ fail 1

✖ failing tests:

test at test/runtime/pruning.test.ts:266:1
✖ prune moves a folder of the worktree root whose .git names a gitdir that is gone into the project's archive, every file byte for byte, with Git's failure escaped on its line, once (470.194882ms)
  Error [LimenError]: the worktree <cache>/limen-plant-d86iTr/.repo-limen-worktrees/stale<TAB>folder of job none cannot be read: fatal: gitfile does not point to a valid repository: <cache>/limen-plant-d86iTr/.repo-limen-worktrees/stale<TAB>folder/.git
      at environmentError (file:///<cache>/fails-before-nxp3X8/src/outcome.ts:137:9)
      at worktreeChanges (file:///<cache>/fails-before-nxp3X8/src/project/git.ts:377:8)
      at keptCandidates (file:///<cache>/fails-before-nxp3X8/src/runtime/pruning.ts:578:19)
      at prunePass (file:///<cache>/fails-before-nxp3X8/src/runtime/pruning.ts:516:15)
      ...
    class: 'environment',
    code: 'GIT_FAILED',
    next: null
```

The block above is the main session's run after fix round 2 (G1), whose move test starts at `:266` (it was at `:248`
before G1; its name is unchanged). The `LimenError` is thrown in `keptCandidates` (`src/runtime/pruning.ts:578` at
`HEAD`) and reached from `prunedTwice` at `:275`. The read before the prune (`:274`) catches its own `GIT_FAILED` and
returns its message, so it is not the source of the failure.

## Escape proof

F1's check: with `unregisteredReason` edited by hand to leave Git's part unescaped (the edit was undone after the run),
`node --test --test-name-pattern="gitdir that is gone into" test/runtime/pruning.test.ts` → exit 1, `ℹ tests 1`,
`ℹ pass 0`, `ℹ fail 1`. The diff of the assertion (the temporary directory shown as `<tmp>`, the archive's time as
`<time>`, the file contents and the stack left out, the line's second copy in `rawControl` shortened with `…`; `\t` is
a raw tab in node's output and `\\t` an escaped one):

```
test at test/runtime/pruning.test.ts:248:1
✖ prune moves a folder of the worktree root whose .git names a gitdir that is gone into the project's archive, every file byte for byte, with Git's failure escaped on its line, once (391.853276ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
      lines: [
  +     'archived <tmp>/.repo-limen-worktrees/stale\\tfolder to <tmp>/repo/.limen/archive/unregistered/stale\\tfolder-<time> (job none): the directory is not a registered Git worktree; Git cannot read it: the worktree <tmp>/.repo-limen-worktrees/stale\tfolder of job none cannot be read: fatal: gitfile does not point to a valid repository: <tmp>/.repo-limen-worktrees/stale\tfolder/.git'
  -     'archived <tmp>/.repo-limen-worktrees/stale\\tfolder to <tmp>/repo/.limen/archive/unregistered/stale\\tfolder-<time> (job none): the directory is not a registered Git worktree; Git cannot read it: the worktree <tmp>/.repo-limen-worktrees/stale\\tfolder of job none cannot be read: fatal: gitfile does not point to a valid repository: <tmp>/.repo-limen-worktrees/stale\\tfolder/.git'
      ],
  +   rawControl: [
  +     'archived <tmp>/.repo-limen-worktrees/stale\\tfolder to … cannot be read: fatal: gitfile does not point to a valid repository: <tmp>/.repo-limen-worktrees/stale\tfolder/.git'
  +   ],
  -   rawControl: [],
      wordsHoldTab: true
```

`wordsHoldTab: true` shows that Git's words held the raw tab, so the Git branch of the test ran; the whole line and the
raw-control check both failed without the escape.

Fix round 2 ran the same check on the G1 test, with the same hand edit, undone after the run: `node --test
--test-name-pattern="gitdir that is gone into" test/runtime/pruning.test.ts` → exit 1, `ℹ tests 1`, `ℹ pass 0`, `ℹ fail
1`, at `test/runtime/pruning.test.ts:266:1`, with the same diff as above: the actual line holds the raw tab where the
expected one holds `\\t`, `rawControl` holds that line, and `wordsHoldTab: true`.

## Reword proof

G1's check (fix round 2). `src/project/git.ts:377` was edited by hand so that the message reads `cannot read the
worktree ${cwd} of job ${job ?? "none"}: ${words}`, with the path kept. The edit was undone after the runs.

1. With the round-1 test, before G1: `node --test --test-name-pattern="gitdir that is gone"
   test/runtime/pruning.test.ts` → exit 1, `ℹ tests 2`, `ℹ pass 1`, `ℹ fail 1`. The guard passed. The move test failed
   on the line alone, while the folder was gone, archived byte for byte and moved once. The diff, shown in the same way
   as in `## Escape proof`:

   ```
   test at test/runtime/pruning.test.ts:248:1
   ✖ prune moves a folder of the worktree root whose .git names a gitdir that is gone into the project's archive, every file byte for byte, with Git's failure escaped on its line, once (731.553767ms)
     AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
     + actual - expected
         lines: [
     +     'archived <tmp>/.repo-limen-worktrees/stale\\tfolder to <tmp>/repo/.limen/archive/unregistered/stale\\tfolder-<time> (job none): the directory is not a registered Git worktree; Git cannot read it: cannot read the worktree <tmp>/.repo-limen-worktrees/stale\\tfolder of job none: fatal: gitfile does not point to a valid repository: <tmp>/.repo-limen-worktrees/stale\\tfolder/.git'
     -     'archived <tmp>/.repo-limen-worktrees/stale\\tfolder to <tmp>/repo/.limen/archive/unregistered/stale\\tfolder-<time> (job none): the directory is not a registered Git worktree; Git cannot read it: the worktree <tmp>/.repo-limen-worktrees/stale\\tfolder of job none cannot be read: fatal: gitfile does not point to a valid repository: <tmp>/.repo-limen-worktrees/stale\\tfolder/.git'
         ],
         rawControl: [],
         wordsHoldTab: true
   ```

2. With G1 and the same reword: the same command → exit 0, `ℹ tests 2`, `ℹ pass 2`; `node --test
   test/runtime/pruning.test.ts` → exit 0, `ℹ tests 16`, `ℹ pass 16`, `ℹ fail 0`. A reworded message fails no prune
   test.

## Deviations from the ticket

None in substance. Details the ticket left open:
- The helpers `staleGitFile`, `statusFailure` and, since fix round 2, `statusReadFailure` in the test file, and the type
  `CandidateReads` and the function `candidateChanges` in `src/runtime/pruning.ts`. `candidateChanges` returns the
  `LimenError` instead of throwing it, which is the codebase's `T | LimenError` pattern (as `src/job/record.ts`).
- Decision 4 says the line ends with "`shownField` of Git's words"; Change 1 puts the error's message whole there, and
  that message holds Git's words after the status read's own wording (`worktreeChanges`, `src/project/git.ts:377`).
  Since fix round 2 (Decision 5, G1) the test reads that message from `worktreeChanges` and no longer repeats its
  wording.
- In fix round 2 the line's Git part follows the status read's message (`statusReadFailure`), while the check that
  Git's words hold the raw tab still follows Git's own words (`statusFailure`), as in fix round 1. If the two ever
  disagreed (a change of the "no checkout" rule in `src/project/git.ts`), the line check would still follow what the
  prune read.
- The move test's name says "with Git's failure escaped on its line" (was "with Git's failure on its line"), since it
  now proves the escape.

## Unmeasured

- `unmeasured`, and no M-NN in `plan.md` → `## Measurement` covers it: on the seat, a folder that is already stuck in a
  worktree root is moved by the first daily prune after the deployment, and the project's daily steps succeed again
  (Migration). This depends on the seat's Git 2.56.1 giving the same wording as this machine's Git, which the test
  above shows.

## Open points

1. Resolved in fix round 1 (F2, `## Done` item 4): `docs/jobs.md:139` now names the registered worktree and the move.
   Like `docs/commands.md:313`, it does not name the case of open point 4.
2. On a Git that reads such a `.git` file as `not a git repository` (older wording), the guard test would fail. This
   is read from the code and was not run (guessed for older Git versions): at `HEAD` and after this change, such a Git
   makes `worktreeChanges` report "no checkout" for a registered worktree with a broken `.git`. The prune then removes
   that worktree (`no job records this worktree`), with its untracked files. This machine's Git and the seat's Git
   2.56.1 use the new wording, so the guard holds here. The older-wording case is outside D-139 and was not changed.
3. A folder Git does not register whose status Git cannot read, and which lies below a kept candidate or holds a
   registered worktree, stays, as any folder there stays (the `inKept` and `registeredBelow` rules). Its `kept` line,
   if it has one, does not carry Git's failure. No case like this was seen, and the ticket does not ask for one.
4. From review round 1, note 1 (proven by the reviewer, for gate 5.4): a folder that a job's record in `.limen/jobs/`
   still names as its worktree fails the daily prune with `GIT_FAILED` in
   `unlandedWorktrees` (`src/job/unlanded.ts:231`), before `keptCandidates` runs, so it does not move. D-139 keeps
   `worktreeChanges` and its other callers as they are, and AC-8 confines the change of `src/` to
   `src/runtime/pruning.ts`, so this round does not change it.
