<!-- PL: Ticket R-187 (A-021, T-38, T-23; D-243 (5), (12)–(14)): merge `limen land` to zwykłe `git merge` w checkoucie,
więc krok hold, który przesunie `main` po ostatnim sprawdzeniu, może wrócić na `main` razem z landem. Zmiana: merge
budowany bez dotykania checkoutu (`git merge-tree --write-tree`, git 2.38 jako sprawdzana cecha), a `main` przesuwa
jedyny mover (`moveMain`) od HEAD trzymanego przez validate, metodą compare-and-swap; `closeFailure` mówi, że nic nie
zapisało tylko zamknięcie; land, który nic nie zamyka, zapisuje sam board własnym commitem; polecenia, które piszą
board, odmawiają w zakresie joba. Stan: done, tryb delegated; poprawka F1 z rundy 1 (plik ignorowany na ścieżce
merge'a odrzucany już w validate, decyzja (6)), recenzja zamknięta w rundzie 2. -->

# R-187 Land's merge moves the target by compare-and-swap

## Problem

D-243 (5), quoted from `plan.md`: "R-187 (M) "Land's merge moves the target by compare-and-swap": the merge built in a
temporary index and moved by the one mover of `main` (`src/project/main-move.ts`, as the owner step's merge),
`closeFailure` saying only the close wrote nothing, a closing commit that writes only the board after a land that closes
nothing, and the ticket commands refused inside a job". Its readings: "(12) the compare-and-swap reuses the temporary
index merge and the mover of `main` the owner step uses, with no new git version; (13) `limen ticket start`, `drop` and
`commit` refuse inside a job's scope, as the sweep does (`SWEEP_IN_JOB`), since only Limen's commands on `main` write
the board (T-23); (14) a land that closes nothing writes the board by its own closing commit when the merge changed it
(A-021)". Decision (1) below amends (12) for the merge's build.

A-021's Decision, quoted from `audit.md`: "fix — Land is a sequence of steps recorded in the record (`merged`,
`closed`, `cleaned`); … The closing commit (ticket move, board, `limen spec fix`, generated `outcome.md`) is built
atomically (temporary git index, `main` updated only from the expected value). Every error ends with exit ≠ 0, a
message and the exact next command. The closing commit goes through the project's pre-commit hooks."

The notes of `## Tickets` this ticket takes (D-243: "The notes of `## Tickets` that name R-071 go to the part that
builds what they name"):
- R-134 OP 2: "`limen land`'s merge is no compare-and-swap of `HEAD`, so a hold step that moves `main` between land's
  validate and its merge lets that land bring the held commit onto `main` …; land's check is a held fact, so the window
  is only between its re-check under the land's lock and `git merge`".
- R-165 Open point 2: "a land with `--keep-open`, or of a job that names no ticket, whose branch adds or moves a ticket
  leaves `main`'s board stale after the merge, since no closing commit writes it, and the next land or `ticket check`
  refuses with `limen spec fix`".
- R-165 Open point 4: "a job that runs `limen ticket commit`, `start` or `drop` in its worktree commits the board on its
  branch, which land refuses (`BRANCH_CHANGES_BOARD`)".
- R-140 OP 3 (b), R-156 OP 2: "when a fact that the close after land's merge held changes before the close takes its
  lock, `readAgain` (`src/operation.ts`) throws `stateChanged`'s "… changed since the command checked it, so it wrote
  nothing; run it again", and `closeFailure` (`src/job/landing.ts`) puts it after "job <id> merged onto <target>, but
  its tickets stay active:", so the land says it wrote nothing though its merge is written".

Facts at `81fc3ac1` (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. `mergeStep` (`src/job/landing.ts`) reads `before = headCommit(repository)` in apply, then `mergeCommit`
   (`src/project/git.ts`) runs `git merge --no-edit -m <fmt-merge-msg> <tip>` in the checkout, and on a failure beside
   uncommitted files runs `abortMerge`. Nothing compares the target's HEAD with the one validate read: validate holds
   the held commits the branch reaches (`checkHeldCommits`), not the target's HEAD.
2. The one mover of `main` is `moveMain` (`src/project/main-move.ts`): it refuses uncommitted work on the paths the move
   changes (`uncommittedOnMove`), runs `beforeMove`, moves HEAD from `from` to `to` by `moveHead`'s `update-ref HEAD
   <to> <from>` (false when HEAD left `from`, then `headMoved()`), follows with the two-way read-tree (`followCommit`),
   runs `afterMove` also when the follow failed, and then throws CHECKOUT_BEHIND (`checkoutNotFollowed`). The owner
   step (`src/runtime/owner-step.ts`, `mergeOf`) builds its merge with `mergeTreesInto` (`git read-tree -m
   --aggressive` in a temporary index) and `commitMergeTree` (`commit-tree`, no hook).
3. `git read-tree -m --aggressive` merges no file content: a file both sides changed stays unmerged even where their
   hunks do not touch, which `git merge` (ort) merges. `git merge-tree --write-tree` (git 2.38) makes the same merge as
   `git merge` without touching the index or the worktree, and lists the conflicted paths. Git is declared by the feature
   `git worktree list --porcelain -z` (2.36, `GIT_FEATURE` in `src/platform/requirements.ts`), probed in a new bare
   repository. The laptop runs git 2.56.1 (D-060); the seat's agents' git passed block `guard` of step 6.7, whose check
   is "the agents' git reports a symbolic ref's update as ref:<target> (2.46 or later)"
   (`adrian-rebuild/tools/seat-check.mjs`).
4. `mergedFrom` reads where the target was from the merge's result (a fast-forward: `before`; a merge commit: its first
   parent; no commit: `sha`).
5. `closeStep` writes `closed: { sha: null }` with no commit when `features` is undefined (`--keep-open`, or a record
   that names no ticket) and when the close finds no active ticket. `commitOnHead` (`src/spec/lanes.ts`) builds a commit
   in a temporary index from a held head through the project's `pre-commit`, `prepare-commit-msg` and `commit-msg`
   hooks, regenerates the board from the index (`boardEntries`), and moves the branch by compare-and-swap; `limen spec
   fix` (`src/spec/spec-fix.ts`) uses it with `entries: async () => []` to write the board alone. Coverage rule (2)
   covers a commit whose trailer is `Limen-Command: land <id>` and whose paths are the board or ticket folders
   (`isClosePath`, `src/project/coverage-rule.ts`).
6. The commands whose registry entries carry `BOARD_WRITE` (`src/registry.ts`): `ticket start`, `ticket drop`, `ticket
   renumber`, `ticket commit`, `ticket done`, `spec fix` and `spawn` (a worker's spawn by its ticket's number starts
   the ticket, R-181). The seat sweep refuses inside a job's scope through `ownJobScope()`
   (`src/runtime/launcher.ts`) with `SWEEP_IN_JOB` (`refuseInJob`, `src/runtime/sweeping.ts`), tested in
   `test/cli/sweep.test.ts`.
7. `closeFailure` builds `job <id> merged onto <target>, but its tickets stay active: <the failure's message>`, so a
   STATE_CHANGED from the close's re-read ends in "so it wrote nothing; run it again".
8. `LandInjection` (`src/job/landing.ts`, R-185) is the tests' seam: `checked` runs after land's checks and before its
   lock.

Rules: A-021, T-38 (validate holds what apply relies on; a write moves a ref only from the value it read), T-23 (only
Limen's commands on `main` write the board), T-25 (one mover of `main`), T-01 (loud), T-37 (`next`), z. 12, z. 14.

## Change

1. Tests first, failing at `81fc3ac1`:
   - `test/job/landing.test.ts`: a commit made on the target through a new `LandInjection` seam `beforeMove`, which
     runs after the merge is built and before the target moves, ends the land with STATE_CHANGED (exit 3): nothing
     merged, no `landed` marker, the commit stays the target's tip, and the checkout is as it was; the same for a hold
     step's move of the target off a commit in that seam (the target moved back to its parent).
   - `test/cli/land.test.ts`: a job whose branch and the target each changed one file in hunks apart lands with a merge
     commit whose tree holds both changes, as `git merge` lands it; a fast-forward land moves the target to the tip with
     no merge commit; a merge commit's message stays `Merge branch 'limen/<id>'`; the marker's `from` is the target's
     commit before the land in both cases.
   - `test/cli/land-refusals.test.ts`: a conflicting land exits 4 with MERGE_FAILED naming each conflicted path, beside
     uncommitted files or not, and leaves HEAD, the index and the checkout as they were, with no `MERGE_HEAD` (the test
     that asserts `abortMerge`'s result changes to this).
   - `test/cli/land.test.ts`: a land with `--keep-open`, and a land of a job whose record names no ticket, whose branch
     adds a ticket folder, ends with a commit after the merge that changes only `spec/build.md`, with the subject `Board:
     after the land of job <id>` and the trailer `Limen-Command: land <id>`, recorded as the step's `closed.sha`; `limen
     ticket check` passes after it; a land whose merge leaves the board as generated makes no such commit.
   - `test/job/landing.test.ts`: a close whose held facts change before its lock fails with a message that says the
     merge onto the target is written and only the close wrote nothing, and never says the land wrote nothing.
   - `test/cli/ticket.test.ts`: `limen ticket start`, `drop`, `renumber`, `commit`, `done` and `limen spec fix` inside a
     job's scope exit 1 with `BOARD_IN_JOB` before any write (the snapshot is identical), as `test/cli/sweep.test.ts`
     makes a job's scope for `SWEEP_IN_JOB`.
   - `test/platform/requirements.test.ts` and `test/cli/init.test.ts`: a git that lacks `git merge-tree --write-tree`
     refuses with MISSING_FEATURE naming it and git 2.38.
2. `src/project/git.ts`: one function that builds the merge of two commits with `git merge-tree --write-tree -z
   --name-only` (no index, no worktree, no hook) and returns its tree or the conflicted paths; `mergeCommit` and
   `abortMerge` go when nothing else calls them. The merge commit is `commitMergeTree` of that tree with the parents
   `[before, tip]` and the message `git fmt-merge-msg --no-log` gives today.
3. `src/job/landing.ts`: validate holds the target's HEAD (`before`) as a held fact, so a commit there before the land's
   lock ends it in STATE_CHANGED; `mergeStep` builds the merge of `before` and the held tip (a fast-forward when `before`
   is an ancestor of the tip, no move when the tip is in `before` already) and moves the target with `moveMain` from
   `before` with `by: "land"`, its `headMoved` and `uncommitted` failures STATE_CHANGED naming what changed, its
   `beforeMove` the seam of Change 1, and its `afterMove` writing the `landed` marker, so a checkout that cannot follow
   (CHECKOUT_BEHIND) still has its merge recorded; the marker's `from` is `before`, and `mergedFrom` goes; a conflict
   is MERGE_FAILED naming the conflicted paths, with nothing written. `LandInjection` gains `beforeMove`.
4. `src/job/landing.ts`: `closeFailure` says that the merge is written and only the close wrote nothing, with what
   changed and that a run again closes the tickets, for a STATE_CHANGED from the close's re-read as for a refusal of its
   validate.
5. `src/job/landing.ts`: a land that closes nothing (`--keep-open`, a record that names no ticket, or no active ticket)
   whose merged HEAD holds a board other than the one its ticket folders generate makes one `commitOnHead` from that
   HEAD with no entries of its own (the board comes from `boardEntries`), the subject `Board: after the land of job
   <id>` and the trailer `commandTrailer("land", id)`, under the lock of the ticket lanes the close takes, and records
   it as `closed.sha`; otherwise it records `closed: { sha: null }` as today.
6. `src/runtime/launcher.ts` or the module of the board's writers: one function that refuses with `BOARD_IN_JOB`
   inside a job's scope (`ownJobScope()`), the message naming the scope, that only Limen's commands on the project's
   `main` write the board, and that a job commits its ticket files with `git commit`, the land writing the board; called
   first by the validate of `ticket start`, `ticket drop`, `ticket renumber`, `ticket commit`, `ticket done` and `spec
   fix`; `BOARD_IN_JOB` joins `BOARD_WRITE` in `src/registry.ts` only for those six (spawn keeps its list).
7. `src/platform/requirements.ts`: the git probe also runs `git merge-tree --write-tree` on two commits of its bare
   repository (made with `commit-tree` of the empty tree and a fixed identity), and `NEWER_GIT` names 2.38; the
   message of MISSING_FEATURE names the feature that failed.
8. `docs/commands.md` (land's merge, MERGE_FAILED, the board after a land that closes nothing, `BOARD_IN_JOB` for the
   six commands), `docs/setup.md` or `docs/seat/README.md` where they name git 2.36, and the header comments of the
   changed modules (words replace words, T-09).

## Out of scope

- The owner step's merge (`mergeOf`, `src/runtime/owner-step.ts`) keeps `read-tree --aggressive`: an owner change
  touches only owner files, which a job's branch never changes (`OWNER_FILES`).
- Land's conditions over the records: R-071 (done).
- A spawn inside a job's scope: unchanged.
- The `## System requirements` row of git: the main session updates it in this ticket's commit.

## Acceptance

- AC-1: `node --test test/job/landing.test.ts` → exit 0.
- AC-2: `node --test test/cli/land.test.ts` → exit 0; `node --test test/cli/land-refusals.test.ts` → exit 0.
- AC-3: `node --test test/cli/ticket.test.ts` → exit 0.
- AC-4: `node --test test/platform/requirements.test.ts` → exit 0; `node --test test/cli/init.test.ts` → exit 0.
- AC-5: `node --test test/project/git.test.ts` → exit 0; `node --test test/help.test.ts` → exit 0; `node --test
  test/registry.test.ts` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-187.fails
  test/job/landing.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts test/cli/ticket.test.ts` → exit 0; its
  run in `outcome.md` → `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-187.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings src/job/landing.ts src/project/git.ts src/platform/requirements.ts
  src/registry.ts test/job/landing.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts test/cli/ticket.test.ts`
  → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9 (judgment): the target moves only from the HEAD validate held, through `moveMain`; no land runs `git merge` in
  the checkout; no command that writes the board runs inside a job's scope.

## Migration

None: no format on disk changes. A land that a stop left after its merge goes on from its record as before (R-103).
The git requirement rises from 2.36 to 2.38 as a probed feature; the seat's agents' git is 2.46 or later (step 6.7).

## Risk

- A land that git's ort merge resolves with a rename or a mode change resolves the same way, since `merge-tree` runs the
  same merge; the tests of Change 1 pin the content merge and the conflict.
- A land run again after the board's commit and before its marker finds the board as generated and records `closed: {
  sha: null }`; the commit stays covered by its trailer, so only the record's pointer is lost.
- A checkout that cannot follow the move (CHECKOUT_BEHIND) keeps `moveMain`'s message, whose git commands finish the
  follow; the merge is recorded, so a run again goes on with the close.

## Rollback

`git revert $(git log --format=%H --grep='^R-187:' adrian-rebuild)`. Nothing on disk changes shape; a board commit
made by a land stays a covered commit of `main`.

## Decisions

- 2026-12-08 (settled by `limen-rebuild-96` under D-183 while writing this ticket, Adrian's to overturn): (1) the merge
  is built with `git merge-tree --write-tree`, not `read-tree --aggressive` as D-243 (12) read it: the temporary index
  merges no file content, so a land of two changes to one file in hunks apart, which `git merge` lands today, would
  refuse with MERGE_FAILED and send the job to another round (priority 1, reliability, and 3, autonomy); `merge-tree`
  makes `git merge`'s own merge outside the checkout. The cost is git 2.38 as the declared feature (D-243 (12)'s "no
  new git version" changes): the laptop's git is 2.56.1 and the seat's agents' git passed step 6.7's 2.46 check.
  D-243 (12)'s compare-and-swap through `moveMain` stays. (2) The merge commit is made by `commit-tree`, so no project
  hook runs on it, as on the owner step's merge (R-135 Decision 7); the project's hooks keep running on the closing
  commit (A-021). (3) The target's HEAD is a held fact of validate, so the compare-and-swap moves the target only from
  the HEAD every check read. (4) The board-only commit's subject is `Board: after the land of job <id>`, its trailer
  `Limen-Command: land <id>` (coverage rule (2)). (5) The refusal is `BOARD_IN_JOB` for the six commands that write the
  board (D-243 (13) names three; its reason, T-23, covers `renumber`, `done` and `spec fix` too), `next` null, since the
  job's way is `git commit` of its ticket files.
- 2026-12-08 (night run, review round 1 note 1, settled under D-183 from T-38, T-01 and priority 1; a night default for
  Adrian to confirm): (6) F1: land's validate refuses, among the paths its merge changes, every file `moveMain` would
  refuse (`uncommittedOnMove`, `src/project/main-move.ts`: a file the worktree changes, one the index lacks, ignored or
  not, and one the index changes), with UNCOMMITTED_OVERLAP naming each file, so a branch that commits a path the
  target's checkout holds as an ignored file ends in that refusal before any work (exit 1, nothing written, the file
  kept), not in a STATE_CHANGED that says the file changed and that no run again mends. Validate holds that read, as it
  holds `git status` today. `moveMain` and its listing stay as they are: the two-way read-tree refuses to overwrite an
  untracked file too, and an ignored file may hold work or a secret, so `git merge`'s silent overwrite does not come
  back. A test in `test/cli/land-refusals.test.ts`, failing on the round-1 tree: such a land exits 1 with
  UNCOMMITTED_OVERLAP naming the file, leaves HEAD, the index and the checkout as they were, and keeps the file.
