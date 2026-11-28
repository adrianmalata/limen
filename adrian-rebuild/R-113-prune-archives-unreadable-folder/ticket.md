<!-- PL: Ticket R-113 (A-093, D-139): folder katalogu worktree, którego Git nie rejestruje, a którego `git status` pada
(Git 2.56.1: plik `.git` wskazuje nieistniejący gitdir), zatrzymuje dzienny prune z `GIT_FAILED` co minutę. Prune
przenosi taki folder w całości do `.limen/archive/unregistered/` z linią, która niesie błąd Gita; zmiana tylko
w `src/runtime/pruning.ts`, a `worktreeChanges` i jego inni wywołujący zostają bez zmian. Stan: napisany 28.11 przy
`0352dab`; zamknięty w przebiegu weekendowym po dwóch rundach poprawek z recenzji (F1–F2: test escapowania i zdanie
`docs/jobs.md`; G1: test bierze komunikat z `worktreeChanges`). -->

# R-113 The daily prune archives an unregistered folder whose status Git cannot read

## Problem

A-093 (`audit.md`), from R-104's night question Q-104: Git 2.56.1 answers `git status` in a folder whose `.git` file
names a gitdir that is gone with `fatal: gitfile does not point to a valid repository: <path>/.git`. `worktreeChanges`
reads only the older wording `not a git repository` as "no checkout", so it throws `GIT_FAILED`, and the prune's held
checks, which come first (R-104 Decision 1), stop the daily prune before anything moves. The project's daily steps then
fail every minute, write no stamp, and the worktree pass waits until someone moves the folder by hand.

D-139 (`plan.md` → `## Decisions`), quoted: "a folder of the worktree root that Git does not register and whose `git
status` fails […] is moved whole by the daily prune into `.limen/archive/unregistered/`, with a line that carries Git's
failure, by D-107 (4)'s letter and z. 29; the change is in `src/runtime/pruning.ts` only, and `worktreeChanges` and its
other callers (spawn, `limen status`, abandon, land, the pass over registered worktrees) stay as they are, so a
registered worktree whose status fails still fails the step with `GIT_FAILED`." D-107 (4): "the daily prune moves every
folder of the worktree root that Git does not register into `.limen/archive/unregistered/`, `.git` or not, so nothing
Git does not hold elsewhere is deleted (z. 29)". T-01: an expected condition is explicit, never a catch-all. T-25: one
module for a policy.

Facts at `0352dab`:
1. `worktreeChanges(cwd, job)` (`src/project/git.ts:359-378`, its comment at `:359-364`): no `.git` → undefined; `git
   status` exit 0 → the paths; a message with `not a git repository` → undefined; any other failure throws
   `environmentError("GIT_FAILED", "the worktree <cwd> of job <job> cannot be read: <Git's words>")`.
2. `keptCandidates(pass)` (`src/runtime/pruning.ts:563-585`) calls `worktreeChanges` for every candidate not inside a
   kept job's folder and without unlanded work, registered or not, before anything moves; a throw ends the prune.
3. `prunePass(pass)` (`src/runtime/pruning.ts:514-547`) moves a candidate that Git does not register
   (`pass.candidates.get(path) === false`) through `archiveUnregistered` (`:553-557`) with the reason of the job whose
   record names it, else `UNREGISTERED` (`:74`, "the directory is not a registered Git worktree"); `pruneLine` (`:80-84`)
   escapes the path, the target and the job with `shownField` (`src/boundary.ts:118`), but not the reason.
4. The test of R-104 Decision 9 (`test/runtime/pruning.test.ts:227-242`) asserts that such a folder fails the prune
   with `GIT_FAILED` naming it and stays byte for byte. The test "a clean candidate whose HEAD has no commit fails the
   prune with GIT_FAILED, and the message names the worktree" (`:339-349`) is a registered worktree (`git worktree add
   --orphan`).
5. `docs/commands.md:313` (the prune's bullet) lists every folder of the worktree root that Git does not register,
   "with its `.git` or not", and says that "a candidate whose `HEAD` has no commit fails the step with `GIT_FAILED`".

## Change

1. `src/runtime/pruning.ts`: when `worktreeChanges` throws a `LimenError` with the code `GIT_FAILED` for a candidate
   that Git does not register, that candidate is not kept: the prune moves it whole into `.limen/archive/unregistered/`
   through `archiveUnregistered`, as R-104 moves any unregistered folder. Its line's reason is the one R-104 gives (the
   reason of the job whose record names it, else `UNREGISTERED`), followed by `; Git cannot read it: ` and the error's
   message whole, escaped with `shownField`, since that message holds a path a job can name (z. 15); the message is
   not parsed (T-01). Any other error, and any error for a registered candidate, is thrown as today. The comments of
   `prunePass` and `keptCandidates` say it and cite D-139.
2. `test/runtime/pruning.test.ts`:
   - The test of R-104 Decision 9 (`:227-242`) becomes: a folder of the worktree root whose `.git` names a gitdir that
     is gone, holding a file no branch holds, is moved by the prune into `.limen/archive/unregistered/`, every file byte
     for byte, its line starts with `archived <folder> to <target> (job none): the directory is not a registered Git
     worktree; Git cannot read it: ` and holds Git's words, and a second prune moves nothing. When this machine's Git
     reads that `.git` as `not a git repository` instead, the line has no Git part and the move is the same (the test
     asserts the move in both cases and the Git part only when `git status` there fails with another message). Its
     comment cites D-139 and A-093. It fails at `HEAD` (the prune throws `GIT_FAILED`).
   - A guard (passes at `HEAD`): a registered worktree with no job record whose `.git` file is overwritten to name a
     gitdir that is gone still fails the prune with `GIT_FAILED`, its message names the worktree, and the folder stays
     byte for byte.
   - The orphan test (`:339-349`) stays as it is.
3. `docs/commands.md:313`: the prune's bullet says that a folder Git does not register is moved also when Git cannot
   read its status (as a `.git` file naming a gitdir that is gone), with the line's reason followed by `; Git cannot read
   it: ` and Git's failure, and that a registered worktree whose status Git cannot read still fails the step with
   `GIT_FAILED`.

## Out of scope

- `worktreeChanges` and its other callers (D-139): spawn, `limen status`, abandon, land and the pass over registered
  worktrees keep their `GIT_FAILED`.
- A failure of `unsavedNested` for an unregistered candidate (an unregistered clone whose `HEAD` has no commit): D-139
  names a failing `git status`; such a clone was not seen, and its failure stays `GIT_FAILED`.
- A registered worktree whose `.git` Git cannot read: it stays and fails the step, as at `HEAD` (D-139).

## Acceptance

- AC-1: `node --test test/runtime/pruning.test.ts` → exit 0.
- AC-2: `node --test test/cli/sweep.test.ts` → exit 0.
- AC-3: `git grep -q 'D-139' -- src/runtime/pruning.ts test/runtime/pruning.test.ts` → exit 0.
- AC-4: `git grep -q 'Git cannot read' -- docs/commands.md` → exit 0.
- AC-5: `node adrian-rebuild/tools/fails-before.mjs test/runtime/pruning.test.ts` → exit 0, its output in `outcome.md`
  → `## Fails before`.
- AC-6: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-113.gate` → exit 0.
- AC-7: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-8 (judgment): of `src/`, only `src/runtime/pruning.ts` changes; only a `GIT_FAILED` of `worktreeChanges` for a
  candidate that Git does not register leads to the move, every other error still ends the prune; the reason carries
  Git's message escaped and unparsed; nothing is deleted.

## Migration

None: no format on disk changes. `.limen/archive/unregistered/` exists since R-104; a folder already stuck in a worktree
root is moved by the first daily prune after the deployment, and the project's daily steps succeed again.

## Risk

- A folder Git does not register whose status fails for another reason (a permission, a Git crash) is moved too, not
  retried: it is moved whole and never deleted, and its line names Git's failure, so nothing is lost (z. 29).
- Git's message holds the folder's path; escaped with `shownField`, it keeps the line one line.

## Rollback

`git revert $(git log --format=%H --grep='^R-113:' adrian-rebuild --)`; no migration to reverse.

## Decisions

Settled when the ticket was written (2026-11-28, by day; the main session's reading of D-139, not a night default):
1. The move covers only a `GIT_FAILED` thrown by `worktreeChanges` for a candidate Git does not register (D-139: "whose
   `git status` fails"); `unsavedNested`'s failures and registered candidates keep `GIT_FAILED` (Out of scope).
2. The reason keeps R-104's wording and adds `; Git cannot read it: ` with the error's message whole, escaped with
   `shownField` (T-18: one wording per cause; z. 15: a job can name the path in it; T-01: no parsing of the message).
3. The test of R-104 Decision 9 changes into the move's test (D-140 confirmed that decision until R-113 by D-139).

Review round 1 (2026-11-28, weekend run; `review.md` → Round 1), the findings to fix:
4. F1 (note 2): Change 1's escape of Git's message (z. 15) gets a test. The move test's folder name holds a control
   character (a tab, as the test "prune names a nested repository whose path holds a tab whole in the kept line"
   does), the test asserts that Git's words, when `git status` there fails with another message than `not a git
   repository`, hold that raw tab, and it compares the whole line: the folder and the target as `pruneLine` shows them,
   then `; Git cannot read it: ` and `shownField` of Git's words, with no raw control character in the line. The line is
   compared whole instead of through a marker and `includes`. F2 (note 3): `docs/jobs.md:139`'s last sentence says
   that the daily prune exits 4 with `GIT_FAILED` for a registered worktree whose `git status` fails, and that a folder
   of the worktree root that Git does not register moves into the archive instead, with Git's failure on its line
   ([Seat sweep](commands.md#seat-sweep)). `docs/jobs.md` joins the paths of `## Change`.

Review round 2 (2026-11-28, weekend run; `review.md` → Round 2), the finding to fix, the last round (protocol step 6):
5. G1 (note 1): the move test no longer copies `worktreeChanges`'s wording (`src/project/git.ts:377`). Before the
   prune it reads the error's message from `worktreeChanges` itself on that folder (a `GIT_FAILED` `LimenError`, caught
   only with that code), so the expected line is `pruneLine`'s folder and target, then `; Git cannot read it: ` and
   `shownField` of that message; the rest of F1 stays (the tab in the name, the raw tab in Git's words, the whole line,
   no raw control character). A reworded message in `src/project/git.ts` then fails no prune test (T-29).
