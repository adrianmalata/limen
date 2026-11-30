<!-- PL: Ticket R-119 (A-093, D-139, D-146 (6)): folder katalogu worktree, którego Git nie rejestruje i którego statusu
Git nie odczyta, ale który rekord joba w `.limen/jobs/` wciąż wskazuje jako swój worktree, zatrzymuje dzienny prune
z `GIT_FAILED` w `unlandedWorktrees`, zanim R-113 zdąży go przenieść. Prune czyta zmiany takich worktree przez
czytnik, który ten jeden przypadek traktuje jak brak checkoutu, więc folder idzie w całości do
`.limen/archive/unregistered/` jak w D-139; inni wywołujący `unlandedWork` zostają bez zmian. Stan: napisany 30.11 przy
`12307a5`, do realizacji przez `rebuild-implementer`. -->

# R-119 The daily prune moves a recorded worktree whose status Git cannot read

## Problem

A-093 (`audit.md`): a folder whose `git status` fails stopped the daily prune with `GIT_FAILED` every minute. D-139
(`plan.md` → `## Decisions`), quoted: "a folder of the worktree root that Git does not register and whose `git status`
fails […] is moved whole by the daily prune into `.limen/archive/unregistered/`, with a line that carries Git's
failure, by D-107 (4)'s letter and z. 29; the change is in `src/runtime/pruning.ts` only, and `worktreeChanges` and its
other callers (spawn, `limen status`, abandon, land, the pass over registered worktrees) stay as they are". R-113 built
it. D-146 (gate 5.4, Adrian: "zgodnie z rekomendacjami") (6): "a fix ticket, R-119: the daily prune moves a folder that
a job's record names as its worktree and whose status Git cannot read, as D-139 moves one no record names, which amends
D-139's "the change is in `src/runtime/pruning.ts` only"", and (8): R-115–R-119 come first in stage 5. Its source,
R-113 `outcome.md` → Open point 4: "a folder that a job's record in `.limen/jobs/` still names as its worktree fails the
daily prune with `GIT_FAILED` in `unlandedWorktrees` (`src/job/unlanded.ts:231`), before `keptCandidates` runs, so it
does not move". Question 6 of `evidence/gate-5.4-placement.md`: the prune "writes no stamp and runs again each minute",
"A-093's harm, a daily prune that fails every minute, stays for it". T-01: an expected condition is explicit, never a
catch-all; T-25: one module for a policy; T-28 (4): a test that fails before the change; z. 29: nothing Git does not
hold elsewhere is deleted.

Facts at `12307a5`:
1. `pruneRepositoryWorktrees` (`src/runtime/pruning.ts:473-492`) lists the candidates (`removalCandidates`: each
   folder of the worktree root by its real path, with whether Git registers it), then, under the worktree lock, calls
   `unlandedWorktrees(root)` (`:483`, defined at `:637-646`), which maps the worktree of each `unlandedWork(root)` work
   to its job, before `prunePass`.
2. `unlandedWork(root, reader)` (`src/job/unlanded.ts:111-118`) → `standingsOf` (`:222-255`) calls
   `worktreeChanges(worktree, entry.id)` for each finished job with a recorded worktree (`:231`); a `GIT_FAILED` there
   ends the prune. A work's `worktree` is undefined when the changes read as undefined (no checkout), so
   `unlandedWorktrees` does not list it (`:247`). Its other callers: spawn (`src/job/spawning.ts:381`), `limen status`
   (`src/project/summary.ts:152`) and the daily retire (`src/runtime/retiring.ts:52`).
3. `keptCandidates` (`src/runtime/pruning.ts:584-612`) keeps every candidate the unlanded map names before it reads the
   candidate's status; `candidateChanges` (`:613-632`) returns the `GIT_FAILED` of a candidate Git does not register
   (D-139), and `prunePass` (`:505-550`) moves such a candidate through `archiveUnregistered` with
   `unregisteredReason(owner, failure)`, the reason of the job whose record names it followed by `; Git cannot read it:
   ` and Git's failure.
4. `test/runtime/pruning.test.ts:266-296`: the move test of R-113 (no record names the folder) and the guard that a
   registered worktree whose status fails still fails the prune (`:297-…`). `docs/commands.md:313` and `docs/jobs.md:139`
   describe both.

## Change

1. `src/job/unlanded.ts`: `unlandedWork` takes an optional reader of a worktree's changes, by default
   `worktreeChanges`, which `standingsOf` calls instead of `worktreeChanges` (fact 2); with the default every caller
   reads as today.
2. `src/runtime/pruning.ts`: `unlandedWorktrees` passes a reader that, for a worktree whose real path is a candidate of
   the pass that Git does not register, returns undefined (no checkout) when `worktreeChanges` throws a `LimenError` with
   the code `GIT_FAILED`, and throws every other error as `worktreeChanges` does; so that job's work has no worktree,
   the unlanded map does not keep the folder, and `keptCandidates`, `candidateChanges` and `prunePass` move it whole into
   `.limen/archive/unregistered/` as D-139 does, its line carrying the job's reason and Git's failure. The job's branch
   commits still count as its unlanded work (`limen status` lists them; nothing on the branch changes). The comments of
   `unlandedWorktrees` and `prunePass` say it and cite D-146 (6).
3. `test/runtime/pruning.test.ts`, failing at `HEAD`: a finished job whose record names a folder of the worktree root
   that Git does not register and whose `.git` names a gitdir that is gone, the folder holding a file no branch holds:
   the prune moves it into `.limen/archive/unregistered/`, every file byte for byte, its line names the job and holds
   `; Git cannot read it: `, and a second prune moves nothing. When this machine's Git reads that `.git` as `not a git
   repository`, the move is the same and the line has no Git part (as R-113's test allows). A guard (passes at `HEAD`):
   the same folder makes `limen status` (or `unlandedWork` with its default reader) still fail with `GIT_FAILED` before
   the prune moves it.
4. `docs/commands.md:313` and `docs/jobs.md:139`: such a folder moves also when a job's record names it, and the
   job's unlanded commits on its branch stay listed.

## Out of scope

- A registered worktree whose status fails: it still fails the step with `GIT_FAILED` (D-139).
- The other callers of `unlandedWork` (spawn, `limen status`, the daily retire): they keep `GIT_FAILED` (D-139); once
  the prune moved the folder, they read no checkout there.
- The job's record: its `worktree` still names the path the folder had.

## Acceptance

- AC-1: `node --test test/runtime/pruning.test.ts` → exit 0.
- AC-2: `node --test test/cli/sweep.test.ts` → exit 0.
- AC-3: `git grep -q 'D-146 (6)' -- src/runtime/pruning.ts test/runtime/pruning.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-119.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-119.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): only a `GIT_FAILED` for a candidate Git does not register reads as no checkout, and only in the
  prune; every other caller and error keeps today's behaviour; nothing is deleted (z. 29).

## Migration

None: no format on disk changes; a folder already stuck is moved by the first daily prune after the deployment.

## Risk

- The job's record still names the moved folder as its worktree; a `limen continue` of that job then finds no worktree
  there and starts from its branch, as for any job whose worktree is gone.

## Rollback

`git revert $(git log --format=%H --grep='^R-119:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-11-30, by day; the main session's reading of D-146 (6), not a night default):
1. The prune passes its own reader to `unlandedWork` rather than catching the error around it, so the other jobs'
   reads go on and only the one condition D-139 names changes (T-01).
