<!-- PL: Ticket R-123 (A-093, D-146 (6), D-162): w projekcie typu workspace z kilkoma repozytoriami przebieg prune
jednego repozytorium czyta niewylądowaną pracę jobów wszystkich repozytoriów, ale za „brak checkoutu” bierze tylko
niezarejestrowane foldery swojego przebiegu, więc zepsuty folder joba z innego repozytorium nadal wywraca dzienny prune
z `GIT_FAILED`. Czytnik bierze niezarejestrowane foldery wszystkich repozytoriów projektu, wylistowane przed
pierwszym przebiegiem. Stan: napisany 30.11 przy `fde147b`, gotowy na noc dla `rebuild-implementer`. -->

# R-123 The prune of a workspace reads every repository's unregistered folders as no checkout

## Problem

A-093 (`audit.md`), Decision `fix`: the daily prune failed every minute on an unregistered folder whose `.git` names a
gitdir that is gone. D-146 (`plan.md` → `## Decisions`, gate 5.4) (6), quoted: "a fix ticket, R-119: the daily prune
moves a folder that a job's record names as its worktree and whose status Git cannot read, as D-139 moves one no record
names". D-162 (2026-11-30, Adrian: "R-123 zgodnie z rekomendacją"): R-119's Open point 1 gets this fix ticket, whose
reader takes the unregistered candidates of every pass of the project.

R-119 `outcome.md` → Open point 1, quoted: "A project that is a workspace with several child repositories (`--repo`):
every pass of the prune reads the unlanded work of all the project's jobs, and the reader takes only the candidates of
its own pass […]. So the pass of repository `a` still throws `GIT_FAILED` for a job of repository `b` whose recorded
folder in `b`'s worktree root Git cannot read, whenever `a`'s pass runs before `b`'s (the order of the job folders).
Proven with a scratch script outside the repository […]: a workspace with child repositories `a` and `b`, a `done` job
of `a`, and a `done` job of `b` whose record names an unregistered folder of `.b-limen-worktrees/` whose `.git` names a
gitdir that is gone. When `a`'s job folder sorts first, `pruneFinishedWorktrees` rejects with `GIT_FAILED`, naming
`b`'s job and the folder; when `b`'s sorts first, it moves the folder." R-119 `review.md` → Round 1, note 1 confirms it.

T-01: a failure is named, never swallowed; T-25 (1): one module for a policy; T-28 (4): a change of mechanism starts
with a test that fails before it; T-29: one reason per test.

Facts at `fde147b` (`src/runtime/pruning.ts`):
1. `pruneFinishedWorktrees` (`:130-139`) runs `pruneRepositoryWorktrees` for each of `archiveUnstarted`'s
   `repositories`, in that order.
2. `pruneRepositoryWorktrees` (`:472-491`) lists its own repository's candidates (`removalCandidates`, `:482`) before
   the worktree lock, then under the lock reads `unlandedWorktrees(root, listed.candidates)` (`:483`).
3. `unlandedWorktrees` (`:645-653`) reads every finished job of the project (`unlandedWork(root, undefined,
   unregisteredChanges(candidates))`), not only the pass's repository's.
4. `unregisteredChanges` (`:661-678`) returns no checkout for a `GIT_FAILED` only when the folder's real path is a
   candidate of `candidates` that Git does not register (`candidates.get(path) === false`); every other error is thrown.
5. `removalCandidates` (`:694-716`) maps each candidate's real path to whether Git registers it (`true`) or not
   (`false`), from `git worktree list` and the folders of the worktree root.
6. The decisions of a pass (`prunePass`, `keptCandidates`) look up `pass.unlanded` only for the pass's own candidates
   (`:595-603`), so a path of another repository in it changes nothing the pass does.

## Change

1. `src/runtime/pruning.ts`: before the first pass, `pruneFinishedWorktrees` lists the candidates of every repository of
   the project (`removalCandidates`, as each pass does), and every pass's `unlandedWorktrees` reads with
   `unregisteredChanges` over the union of the folders that some listing finds unregistered: that first listing of every
   repository and the pass's own listing. Each pass still lists its own repository again before its lock and decides
   only over its own candidates (facts 2 and 6), so nothing a pass removes or moves changes. The doc comments of
   `unlandedWorktrees` and `unregisteredChanges` name every repository's folders instead of "a candidate of this pass".
2. `test/runtime/pruning.test.ts`: in a workspace with two child repositories, where the repository whose pass runs
   first has a `done` job and the other has a `done` job whose record names an unregistered folder of its worktree root
   whose `.git` names a gitdir that is gone, one prune moves that folder into `.limen/archive/unregistered/` and does
   not reject; it fails at `HEAD` with `GIT_FAILED`. The order of the passes is made, not left to chance (the job
   folders' names, fact 1). The workspace fixture follows the existing ones (`test/cli/status.test.ts:322-330`), or
   writes the records directly as R-119's tests do (`test/runtime/pruning.test.ts`, the tests named "prune moves a
   folder of the worktree root that a finished job's record names …").
3. `docs/commands.md` (the prune's bullet, `:313`, where R-119 named the moved recorded folder): one clause that in a
   workspace this holds for a folder of any of its repositories, if the bullet does not already say so.

## Out of scope

- The order of the passes and the number of reads of the unlanded work (one per pass, as at `HEAD`).
- A registered worktree whose status Git cannot read: it still ends the prune (R-113 Decision 1).

## Acceptance

- AC-1: `node --test test/runtime/pruning.test.ts` → exit 0.
- AC-2: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-123.fails
  test/runtime/pruning.test.ts` → exit 0, its run in `outcome.md` → `## Fails before`.
- AC-3: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-123.gate` → exit 0.
- AC-4: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-5 (judgment): a pass removes or moves only its own repository's candidates, as at `HEAD`; the reader treats as no
  checkout only a `GIT_FAILED` of a folder that some listing of the project finds unregistered, and throws every other
  error.

## Migration

None: no format on disk and no CLI changes.

## Risk

- A folder listed as unregistered at the start that a job registers before a later pass is read as no checkout in that
  later pass's unlanded map; by fact 6 the map is read only for the pass's own candidates, which the pass lists again,
  so the folder's own pass decides from its fresh listing.

## Rollback

`git revert $(git log --format=%H --grep='^R-123:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-11-30, by day; the main session's reading of D-162, not a night default):
1. The union is built from a listing of every repository before the first pass, because a pass's unlanded read needs
   the other repositories' unregistered folders before their own passes run; each pass keeps its own listing, so the
   order "list first, read the records second, under the lock" of `pruneRepositoryWorktrees` holds for every pass.
