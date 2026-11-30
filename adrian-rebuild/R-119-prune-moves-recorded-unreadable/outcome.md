<!-- PL: Wynik R-119 (30.11, przy `1d828b7`, recenzja PASS w jednej rundzie): dzienny prune przenosi w całości do
`.limen/archive/unregistered/` folder katalogu worktree, którego Git nie rejestruje i którego statusu Git nie odczyta,
także gdy rekord zakończonego joba wciąż wskazuje go jako swój worktree; linia niesie powód joba i błąd Gita.
`unlandedWork` dostał opcjonalny czytnik zmian worktree (domyślnie `worktreeChanges`), a prune podaje własny, który
tylko ten jeden `GIT_FAILED` czyta jako brak checkoutu; spawn, `limen status` i retire zostają bez zmian. Commity joba
na jego gałęzi dalej liczą się jako jego praca. Dwa nowe testy padają na HEAD, strażnik przechodzi; bramka i check
czyste; otwarty punkt: workspace z kilkoma repozytoriami. -->

# R-119 outcome

## Done

1. `src/job/unlanded.ts` (Change 1):
   - A new exported type `ChangesReader` (`:28`), `(worktree: string, job: string) => readonly string[] | undefined`,
     the read of what `git status` lists in a job's recorded worktree; its comment names the prune as the one caller
     that passes its own reader (D-146 (6)).
   - `unlandedWork` (`:121-131`) takes a third, optional parameter `changes: ChangesReader = worktreeChanges` and passes
     it to `standingsOf`, which calls it where it called `worktreeChanges` (`:235`, `:244`). `jobStandings` and
     `jobStanding` pass `worktreeChanges`. With the default, spawn (`src/job/spawning.ts:381`), `limen status`
     (`src/project/summary.ts:152`) and the daily retire (`src/runtime/retiring.ts:52`) read as before; none of them
     changed.
2. `src/runtime/pruning.ts` (Change 2):
   - `pruneRepositoryWorktrees` passes the pass's candidates to `unlandedWorktrees` (`:483`).
   - `unlandedWorktrees(root, candidates)` (`:645`) calls `unlandedWork(root, undefined, unregisteredChanges(candidates))`.
   - New `unregisteredChanges(candidates)` (`:661`): it calls `worktreeChanges`; on a `LimenError` with the code
     `GIT_FAILED` it returns undefined (no checkout) only when the worktree's real path (`realpathSync`, else the
     resolved path once nothing is there, the key `resolved` gives a candidate) is a candidate that Git does not register
     (`candidates.get(path) === false`). Every other error, and a `GIT_FAILED` for any other path (a registered worktree
     included), is thrown as `worktreeChanges` throws it.
   - So that job's work has no worktree, the unlanded map does not keep the folder, and `keptCandidates`,
     `candidateChanges` and `prunePass` move it whole into `.limen/archive/unregistered/` as D-139 does; the line carries
     the job's reason (`job done`) and `; Git cannot read it: ` with Git's failure. The job's branch commits still count:
     `unlandedWork` returns the job with `worktree` undefined and its commits.
   - The comments of `unlandedWorktrees` (`:639-644`) and `prunePass` (`:514-517`) say it and cite D-146 (6).
3. `test/runtime/pruning.test.ts` (Change 3):
   - The helper `statusReadFailure(folder, job?)` now takes the job the status read names (was always `undefined`);
     the R-113 test calls it as before.
   - New helper `recordedStaleFolder(p, branch?)` (`:318`): a finished (`done`) job `2026-11-30-recorded-1a2b3c4d` whose
     record names the folder `recorded` of the worktree root as its worktree (and `branch`, when given); the folder,
     which Git does not register, holds a `.git` file naming a gitdir that is gone and `notes.txt`, which no branch
     holds.
   - New test (`:331`), fails at `HEAD`: "prune moves a folder of the worktree root that a finished job's record names
     and whose .git names a gitdir that is gone into the project's archive, every file byte for byte, its line naming
     the job and Git's failure, once". It asserts, through `prunedTwice`, that the folder is gone, went into
     `.limen/archive/unregistered/`, holds every file byte for byte, the one line is `archived <folder> to <to> (job
     <id>): job done; Git cannot read it: <the status read's message, escaped>`, and a second prune moves nothing.
     With a Git that reads the `.git` as `not a git repository`, the expected line has no Git part.
   - New test (`:348`), fails at `HEAD` (see Deviations 1): "after the prune moves a recorded folder whose .git names a
     gitdir that is gone, the job's commits on its branch still count as its unlanded work, and the branch keeps its
     tip". The job's branch `limen/recorded` holds one commit that `main` does not reach; after the prune,
     `unlandedWork` lists the job with `worktree` undefined and 1 commit on that branch, and the branch's tip is the same
     commit.
   - New guard (`:373`), passes at `HEAD` and after: "the unlanded work of a finished job whose recorded folder's .git
     names a gitdir that is gone fails with GIT_FAILED, naming the folder and the job, before the prune moves it".
     `unlandedWork(p.root)` with its default reader rejects with `GIT_FAILED` and exactly the message of
     `worktreeChanges(folder, id)`; with a Git that says `not a git repository` it lists no job.
4. `docs/commands.md:313` and `docs/jobs.md:139` (Change 4): the seat-sweep prune bullet says the same move holds when a
   finished job's record still names the folder as its worktree, and that the job's commits on its branch that HEAD
   does not reach stay its unlanded work, which `limen status` lists, with nothing on the branch changed. The last
   sentence of "Unlanded work stays" says the prune moves such a folder also when a finished job's record names it, and
   that the job's commits on its branch stay its unlanded work, listed by `limen status`.

## Proof

All commands run from the repository root on the final tree.

- The main session's runs (`## Agents` → protocol step 4), on the final tree at `HEAD` `1d828b7` (D-160 and D-161,
  which change no code): `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-119.gate` (AC-5) →
  exit 0, `ℹ tests 1633`, `ℹ pass 1633`, `ℹ fail 0` (398.3 s); `node adrian-rebuild/tools/fails-before.mjs --out
  node_modules/.rebuild-review/R-119.fails` (AC-4) → exit 0, the same two tests failing at `HEAD` (`ℹ tests 19`,
  `ℹ pass 17`, `ℹ fail 2`). These are the runs that count; the implementer's below ran before D-161 (a).
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-119.gate` (AC-5), on the final tree: exit 0;
  `ℹ tests 1633`, `ℹ pass 1633`, `ℹ fail 0`, `ℹ cancelled 0`, `ℹ skipped 0` (396.9 s). It includes `tsc --noEmit` and
  `biome check --error-on-warnings .` (AC-6). An earlier run had the same result (exit 0, 1633/1633, 386.8 s), but some
  comments in `src/runtime/pruning.ts` and one sentence in `docs/commands.md` were reworded while it ran, so the gate
  was run again on the final tree.
- `node adrian-rebuild/tools/check.mjs` (AC-6): exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0 (36 files).
- `node --test test/runtime/pruning.test.ts` (AC-1): exit 0, tests 19, pass 19, fail 0.
- `node --test test/cli/sweep.test.ts` (AC-2): exit 0, tests 44, pass 44, fail 0.
- `git grep -q 'D-146 (6)' -- src/runtime/pruning.ts test/runtime/pruning.test.ts` (AC-3): exit 0.
- `npx tsc --noEmit`: exit 0.
- AC-7 (judgment), for the reviewer: the only new `catch` is in `unregisteredChanges` (`src/runtime/pruning.ts:661`);
  it returns undefined only for a `LimenError` with `GIT_FAILED` whose worktree is a candidate of the pass that Git does
  not register, and rethrows everything else. The only caller that passes a reader is `unlandedWorktrees`; every other
  caller of `unlandedWork`, `jobStandings` and `jobStanding` reads with `worktreeChanges`. The move is
  `archiveUnregistered`'s rename, as for R-113; nothing is deleted (z. 29).

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-119.fails` (AC-4), on the final test
file → exit 0 (`fails-before: test/runtime/pruning.test.ts fail at HEAD (exit 1)`); from the file: `ℹ tests 19`,
`ℹ pass 17`, `ℹ fail 2`. The two failing tests are the new move test and the new branch test; the guard and the other
16 tests pass at `HEAD`. Both fail for the expected reason, the `GIT_FAILED` of the unlanded read inside the prune
(`src/runtime/pruning.ts:640` → `src/job/unlanded.ts:231` at `HEAD`):

```
test at test/runtime/pruning.test.ts:331:1
✖ prune moves a folder of the worktree root that a finished job's record names and whose .git names a gitdir that is gone into the project's archive, every file byte for byte, its line naming the job and Git's failure, once (391.259531ms)
  Error [LimenError]: the worktree <gate tmp>/limen-plant-aPV2e4/.repo-limen-worktrees/recorded of job 2026-11-30-recorded-1a2b3c4d cannot be read: fatal: gitfile does not point to a valid repository: <gate tmp>/limen-plant-aPV2e4/.repo-limen-worktrees/recorded/.git
      at environmentError (…/src/outcome.ts:137:9)
      at worktreeChanges (…/src/project/git.ts:377:8)
      at standingsOf (…/src/job/unlanded.ts:231:43)
      at async unlandedWork (…/src/job/unlanded.ts:114:20)
      at async unlandedWorktrees (…/src/runtime/pruning.ts:640:21)
      …
    class: 'environment',
    code: 'GIT_FAILED',

test at test/runtime/pruning.test.ts:348:1
✖ after the prune moves a recorded folder whose .git names a gitdir that is gone, the job's commits on its branch still count as its unlanded work, and the branch keeps its tip (393.610073ms)
  Error [LimenError]: the worktree <gate tmp>/limen-plant-vtPKy9/.repo-limen-worktrees/recorded of job 2026-11-30-recorded-1a2b3c4d cannot be read: fatal: gitfile does not point to a valid repository: …/recorded/.git
      at worktreeChanges (…/src/project/git.ts:377:8)
      at standingsOf (…/src/job/unlanded.ts:231:43)
      at async unlandedWorktrees (…/src/runtime/pruning.ts:640:21)
      …
    code: 'GIT_FAILED',
```

(`<gate tmp>` stands for the gate's private temporary folder, shortened here.) This machine's Git is 2.56.1, the
seat's version, which prints `gitfile does not point to a valid repository`.

## Deviations from the ticket

1. One test more than Change 3 lists: the branch test (`:348`). Change 2 says "The job's branch commits still count as
   its unlanded work (`limen status` lists them; nothing on the branch changes)", and Change 4 puts that into the docs,
   so a test backs it (T-28 (3): a move loses nothing). It reads `unlandedWork` with its default reader, the read
   `limen status` makes (`src/project/summary.ts:152`), not the CLI.
2. Details the ticket left open: the reader's type name `ChangesReader`; the reader is the third parameter of
   `unlandedWork`, so the prune passes `undefined` for the second (the job records, read as by default); the real path
   is taken with `realpathSync` inside the reader, since the reader is synchronous like `worktreeChanges`.

## Unmeasured

- `unmeasured`, and no M-NN in `plan.md` → `## Measurement` covers it: on the seat, a folder already stuck in a
  worktree root that a job's record names is moved by the first daily prune after the deployment, and the project's
  daily steps succeed again (Migration).

## Open points

1. A project that is a workspace with several child repositories (`--repo`): every pass of the prune reads the unlanded
   work of all the project's jobs, and the reader takes only the candidates of its own pass, as Change 2 says ("a
   candidate of the pass"). So the pass of repository `a` still throws `GIT_FAILED` for a job of repository `b` whose
   recorded folder in `b`'s worktree root Git cannot read, whenever `a`'s pass runs before `b`'s (the order of the
   job folders). Proven with a scratch script outside the repository (not part of the change), on the final tree: a
   workspace with child repositories `a` and `b`, a `done` job of `a`, and a `done` job of `b` whose record names an
   unregistered folder of `.b-limen-worktrees/` whose `.git` names a gitdir that is gone. When `a`'s job folder sorts
   first, `pruneFinishedWorktrees` rejects with `GIT_FAILED`, naming `b`'s job and the folder; when `b`'s sorts first,
   it moves the folder. At `HEAD` both orders fail (read from the code, not run: every read there is
   `worktreeChanges`). A fix would let the reader take every pass's candidates, or the
   candidates of the job's own repository, which goes beyond Change 2's "a candidate of the pass". The review's note 1
   confirms it (`review.md`); no ticket of `## Tickets` rewrites the prune, so it stays here (D-092), and whether a fix
   ticket follows is Adrian's decision.
