<!-- PL: Ticket R-171 (A-102, low; D-234 (5)): koniec joba, którego worktree nigdy nie powstał (start odrzucony
przed jego utworzeniem), zapisuje w rekordzie błąd poboczny „git is not on PATH”, bo liczenie commitów uruchamia gita
w nieistniejącym folderze, a ENOENT takiego uruchomienia czytamy jako brak gita. Zmiana: liczenie commitów joba bez
worktree zapisuje, że worktree nie istnieje, a ENOENT znaczy brak gita tylko wtedy, gdy folder roboczy istnieje;
testy padają przed zmianą. Stan: napisany 7.12 przez `limen-rebuild-87`, tryb delegated. -->

# R-171 The end of a job whose worktree was never made records that, not a missing git

## Problem

A-102 (low), its Decision `fix — R-171 (D-234)`; its Evidence, quoted from `audit.md`: "at a0.6.0's seat window
(2026-12-06, step 6.3) the failed review record of F007 (scratch project) held, beside the launch failure of A-101, the
side failure "git is not on PATH; Limen keeps each job in a git worktree", while git ran in the same project before and
after it. `countedCommits` (`src/job/finalize.ts` at HEAD) runs git with the record's `worktree` as its working folder,
a folder the refused launch never made; a spawn whose working folder is missing fails with `ENOENT`, which
`gitStartFailure` (`src/platform/requirements.ts` at HEAD) reads as git missing." Its Direction: "the end of a job whose
worktree does not exist counts no commits and records that the worktree is missing; `ENOENT` reads as git missing only
when the working folder exists; a test of a launch refused before its worktree fails before the change (R-171,
D-234)."

Facts at `9ce59e73`:
1. `src/job/finalize.ts`, `countedCommits(record)`: null without `base`, `branch` or `worktree`; else `commitList(
   worktree, base, branch)` (`src/project/git.ts`), and a failure is thrown; the caller records any throw as the side
   failure of channel "commit count" (`sideFailure`) and counts no commit.
2. `src/project/git.ts`, `git(cwd, …)`: `spawnSync` with `cwd: resolve(cwd)`; an `ENOENT` is tried again, then with
   `/usr/bin/git` or `/usr/local/bin/git`, which on success becomes the process's git for every later call (`gitBin`);
   an `ENOENT` or `EACCES` left is `gitStartFailure(error)` (`src/platform/requirements.ts`): for `ENOENT`
   `MISSING_TOOL`, "git is not on PATH; Limen keeps each job in a git worktree. …". Node's `spawnSync` reports a
   missing `cwd` as `ENOENT` too, so every git call in a folder that is not there names git missing, and the fallback
   sets `gitBin` to an absolute path for the rest of the process although `git` was on `PATH`.
3. Tests: `test/job/finalize.test.ts` (the end and its side failures), `test/project/git.test.ts`.

Rules: z. 1 (an error that names the wrong cause sends the owner after a fault that is not there), T-02 (each code its
one class and cause).

## Change

1. Tests first, failing at `9ce59e73`:
   - `test/job/finalize.test.ts`: the end of a job whose record names a `worktree` that does not exist (a launch refused
     before the worktree) records the side failure of channel "commit count" whose message names that worktree as
     missing, holds no "git is not on PATH", and counts no commit.
   - `test/project/git.test.ts`: a git call (`commitList`, or the module's one runner through a public function) in a
     working folder that does not exist fails with a message that names the folder as missing, not `MISSING_TOOL`, and
     a later call in an existing folder still runs `git` from `PATH` (no fallback was taken).
2. `src/project/git.ts`, `git`: before the spawn, a working folder that does not exist (`existsSync(resolve(cwd))` false)
   throws `environmentError("GIT_FAILED", "git cannot run in <cwd>: the folder does not exist")`, with no retry and no
   fallback; `ENOENT` after the spawn keeps today's reading, which now means git itself.
3. `src/job/finalize.ts`, `countedCommits`: a record whose `worktree` does not exist throws an error "the worktree <path>
   does not exist, so no commit is counted", which the caller records as today; its comment names the case (a launch
   refused before the worktree was made, A-102).

## Out of scope

- Why F007's review launch was refused (A-101, fixed by R-170).
- Other side failures of an end in a missing worktree (the scope's readings): each names its own cause today.

## Acceptance

- AC-1: `node --test test/job/finalize.test.ts` → exit 0.
- AC-2: `node --test test/project/git.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-171.fails
  test/job/finalize.test.ts test/project/git.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-171.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/project/git.ts src/job/finalize.ts test/job/finalize.test.ts
  test/project/git.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): `MISSING_TOOL` for git means git alone, and no caller of `git` that passed a missing folder relied on
  reading it as git missing.

## Migration

None: no on-disk format changes. A record written before keeps its side failure as it was.

## Risk

- A caller that passed a folder about to be made and relied on the retry: none is known; the gate shows one.

## Rollback

`git revert $(git log --format=%H --grep='^R-171:' adrian-rebuild)`.

## Decisions

- 2026-12-07 (settled by `limen-rebuild-87` under D-183, how a decided fix is built): the missing folder is
  `GIT_FAILED` (class `environment`, exit 4, an existing code: git could not run where it was asked), not a new code,
  and the check comes before the spawn, so neither the retry nor the fallback runs for it.
