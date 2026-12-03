<!-- PL: Wynik R-135 (noc 3.12, przy `3cf8814`; recenzja zamknięta po dwóch rundach, bramka 2465/2465): akcja `land-owner <project> <sha>` wymuszonego polecenia kanału
właściciela ocenia commit w klonie kanału (gałąź `limen/owner/*` pobrana do `refs/owner/proposed/*`, jeden rodzic na
`main` agentów, tylko pliki właściciela, najwyżej 1000 linii na plik) i zapisuje rekord `<id>.owner/<sha>` obok kopii.
Nowy krok sweepa (`src/runtime/owner-step.ts`) po kroku hold wprowadza zapisany commit do `main` agentów (fast-forward
albo merge bez hooków z jedynym trailerem `land-owner`), a reguła pokrycia (3) pozwala go opublikować. Jedna funkcja
`moveMain` (nowe `src/project/main-move.ts`) przesuwa `main` dla kroku hold, `replay` i kroku właściciela i przed ruchem
odmawia także zmiany tylko w indeksie. Poprawki rundy 1 (Decyzja 12): krok właściciela nie buduje pustego merge'a, gdy
`main` ma już zmianę rekordu (F1), a akcja czyta najpierw rozmiar pliku właściciela i odmawia kodem 1 pliku większego
niż bufor wyjścia runnera (F2). Pełnej bramki nie uruchomiono (D-161 (a)); testy zakresu, tsc, check.mjs i Biome
przechodzą. -->
# R-135 outcome

## Done

1. The action `land-owner <project> <sha>` (Change 1, `seat/owner-channel.ts`): `ACTIONS` holds `hold` and
   `land-owner` (`landOwner`). Two words exactly (else exit 2, `land-owner <project> <commit>` in `next`); the project's
   state file by its `project`, as `hold` finds it (`projectState`, which now takes the action's words for its
   `next`); 12 to 40 hex digits (`ASKED_SHA`, the renamed `HELD_SHA`). It judges the commit in
   `<stateFolder>/<project>.git`: `OwnerChannelInput` gains `stateFolder`, which the entry point sets to
   `OWNER_STATE_FOLDER` (`/var/lib/limen-owner-channel`), built in `seat/units.ts` from the same constant as the unit's
   `StateDirectory=`; the run still takes `STATE_DIRECTORY`. `cloneOf` takes the project, the state folder, the input
   and the credentials (none for the action). The clone must be a folder (no link); the commit must name one commit of
   the clone; a `refs/owner/proposed/*` ref must reach it (`for-each-ref --contains`); then a commit already on
   `refs/owner/agents` exits 0 and writes nothing; else it must have one parent, that parent on `refs/owner/agents`,
   change at least one path, every path an owner file (`diff-tree -r --no-renames`, `isOwnerPath`), and every owner file
   it adds or changes (modes 100644, 100755, 120000) at most `MAX_CONTEXT_LINES` (1000) lines. Each refusal exits 1,
   names its reason and writes nothing; `next` names the coordinator's remedy and the action again. Then the record
   `<id>.owner/<sha>` (JSON `{ version: 1, project, sha, at }`) through `src/project/published-copy.ts`
   (`ownerRecord`, `writeOwnerRecord`): the folder made 0755 and the file 0644, both under umask 0022; the same commit
   again writes nothing. It prints `<project>: recorded the owner change <sha12>; the next sweep with no job running
   brings it into main, and the owner channel's next run after that publishes it`.
2. The proposed fetch (Change 2): the run's local fetch takes `+refs/heads/limen/owner/*:refs/owner/proposed/*` beside
   `main` and the held branches, forced and not pruned.
3. The owner step (Change 3, new `src/runtime/owner-step.ts`, called in `sweepProject` right after the hold step, so
   before the quota resume and the checks step): it reads the records (`readOwnerRecords`, oldest first) and takes the
   ones whose commit `main` does not hold; HEAD must be `refs/heads/main` with no merge in progress
   (`OWNER_NOT_ON_MAIN`), before `jobsLock(root)` and again under it; a running or starting job (`liveJobs`) makes it
   the line `kept the owner change <sha12> in <root> for the next sweep: job <id> runs`. Per record: a commit the
   checkout lacks (`OWNER_COMMIT_MISSING`), or with no single parent on `main` (`OWNER_OFF_MAIN`), waits; a parent at
   `main`'s tip moves `main` to the commit; otherwise a merge built in a temporary index of the system's temporary folder
   (`mergeTreesInto`: `read-tree -m --aggressive <parent> <main> <sha>`, then `ls-files -u`), written with
   `commitMergeTree` (`commit-tree -p <main> -p <sha> -F -`, no hook), message `Land owner change <sha12>` and the one
   trailer `Limen-Command: land-owner <sha>` (`landOwnerTrailer`); unmerged paths wait (`OWNER_CONFLICT`, the files
   named) and nothing but objects is written. Lines: `brought the owner change <sha12> into main of <root> by
   fast-forward` or `by its merge <sha12>`. Run again, nothing.
4. One mover of `main` (Change 4, new `src/project/main-move.ts`): `moveMain` names the paths of the move
   (`changedPaths`), refuses before anything moves when `uncommittedOnMove` names any (worktree against the index,
   untracked, and the index against the tip through `stagedAgainst`), runs the caller's `beforeMove`, moves by
   `moveHead` (the caller's `headMoved` failure when HEAD left the tip), follows with `followCommit`, runs `afterMove`,
   and throws `CHECKOUT_BEHIND` when the follow failed. `notOnMain` and `checkoutNotFollowed` moved there from
   `src/project/replaying.ts`. The hold step (`HOLD_UNCOMMITTED`, its held branch in `beforeMove`, its wake in
   `afterMove`), `limen replay` (validate's `refuseOverlap` through `uncommittedOnMove`, `UNCOMMITTED_OVERLAP`; apply
   through `moveMain`, `STATE_CHANGED`) and the owner step (`OWNER_UNCOMMITTED`) move `main` only through it, so a
   change staged alone is refused before the move (R-134 Open point 6). `docs/commands.md` says so in **Hold.** and in
   Replay held commits, "before anything moves", with the staged-alone exception gone.
5. Rule (3) (Change 5, `src/project/coverage-rule.ts`): `Tips` gains `ownerChanges` (the records' commits), `ruleOf`
   checks `ownerCovered` before the owner-file check: a commit that changes owner files alone is covered when a record
   names it, or when its one trailer is `land-owner <sha>`, a record names `<sha>`, `<sha>` is its second parent, and
   every path it changes against its first parent is one `<sha>` changes, as `<sha>` has it (Deviation 2).
   `CoveringRule` gains `land-owner`. The owner channel passes its own `<id>.owner/` records (read with `fileStep`, so
   a damaged record fails the project's run); `limen replay` passes the same folder's (`ownerChangesOf`).
6. Texts (Change 6): `MODULES_HEADER` is `Modules: off by default; the owner switches them on in limits.json through
   the owner channel` (91 characters), with the golden in `test/help.test.ts` and the generated list of
   `docs/commands.md`; `requireModule`'s comment says `next` stays null until R-068's `limen ask`; `docs/seat/README.md`
   (the proposed fetch, rule (3) in **A run**, the records in **The copy**, the action in **The forced command**, the
   step in **Sweep**); `docs/setup.md` (Owner files: the change goes through `land-owner`); `docs/commands.md` (the
   step in the Seat sweep summary, a new **Owner changes.** paragraph, replay's land-owner leave); `templates/manual.md`
   (Project files: "Make an owner-file change one commit alone on a branch `limen/owner/<name>` from the current
   `main`, for the owner's `land-owner`, because only that owner channel action brings an owner file into `main`.",
   source comment gains `D-182`), and its reference `test/runtime/context-message/owner-facing-coordinator.md`
   rewritten by `test/rewrite-references.ts` (two lines); the coordinator's budget test passes.
7. Tests (Change 7): new `test/seat/land-owner.test.ts` (18), new `test/runtime/owner-step.test.ts` (9),
   `test/project/coverage-rule.test.ts` (+4, and the two helpers pass `ownerChanges`), `test/seat/owner-channel.test.ts`
   (+1 proposed fetch; the actions test names `hold, land-owner`; the input gives `stateFolder`),
   `test/runtime/hold-step.test.ts` (+1), `test/cli/replay.test.ts` (+2; the channel's input gives `stateFolder`),
   `test/cli/sweep.test.ts` (+1), `test/help.test.ts` (the header).
8. Review round 1 fixes (`ticket.md` → Decision 12):
   - F1 (`src/runtime/owner-step.ts`): `holdsChange` says whether `main`'s tip has a commit's change already, each path
     the commit changes against its one parent being on the tip as the commit has it, which is exactly when the
     three-way merge would be the tip's tree. `bring` checks it after the parent count and before the parent-on-`main`
     check, so a second record of one change moves nothing, builds no merge and says `main of <root> has each file the
     owner change <sha12> changes as it has it already, so nothing moves`; `due` leaves such a record out, so the next
     sweep does nothing for it. `ownPaths` returns undefined for a commit the checkout lacks or with no single parent,
     so that case is never vacuously "held". The two `OWNER_OFF_MAIN` messages come from one `offMain`.
     `docs/commands.md` (**Owner changes.**) names the new line and the case.
   - F2 (`seat/owner-channel.ts`, `seat/program.ts`): `MAX_OUTPUT_BYTES` (16 MiB, the runner's `maxBuffer`) is exported
     from `seat/program.ts`; `judgeOwnerChange` reads each added or changed owner file's size with `git cat-file -s`
     (`largeFiles`) before `longFiles` reads its text, and refuses with exit 1, `refused: <sha12> makes owner files too
     large to publish, over 16777216 bytes: <path> (<n> bytes)`, with `PREPARE_AGAIN` in `next`. A size git does not
     give as digits exits 4. `docs/seat/README.md` (the forced command) names the 16 MiB limit.
   - Tests: `test/runtime/owner-step.test.ts` +2 (two records of one change: the step brings the first and says so for
     the second, `main` unchanged; the next step moves nothing and says nothing), `test/seat/land-owner.test.ts` +1 (an
     owner file of `MAX_OUTPUT_BYTES + 1` bytes on one line, written for real: about 0.35 s, so no test knob).

## Deviations

Technical choices inside the ticket's direction, settled here:

1. Change 4's function is `moveMain` in a new module, `src/project/main-move.ts` (a basename no tracked file has,
   D-189). `notOnMain` and `checkoutNotFollowed` moved there with it, since `replaying.ts` imports the mover and the
   mover needs `checkoutNotFollowed`, which would otherwise make an import cycle. The mover takes its caller's failures
   (`uncommitted`, `headMoved`, `next`) and two hooks (`beforeMove`, `afterMove`), so each caller keeps its codes and
   the hold step keeps its order (branch after the check, wake also when the follow fails); replay's validate refuses
   through the mover's check (`uncommittedOnMove`) with exit 1 before apply (T-38), and apply's `moveMain` checks again
   (`STATE_CHANGED`).
2. Rule (3)'s merge branch is stricter than Change 5's words: each path the merge changes against its first parent must
   be one the recorded commit changes, with the recorded commit's content (`diff-tree <sha> <merge>` names none of
   them). A three-way read-tree takes a path from the second side only where the base and the first agree, so every
   merge the owner step builds passes, while a merge with the trailer that brings another owner file, or other content
   in the recorded files, is covered by nothing (AC-7, z. 16).
3. The step's read-tree is `--aggressive`, so the merge of a commit that deletes an owner file resolves; a path both
   sides changed still stays unmerged (`OWNER_CONFLICT`).
4. A record that waits ends once a newer record's commit on `main` changes every path its own commit changes (any path,
   when the checkout lacks its commit or it has no single parent), and the step goes on past a waiting record to the
   later ones, naming the waits together afterwards (one `LimenError` with the first one's class and code, every
   message on its own line). Without both, a record whose change the coordinator prepared again would fail every sweep
   and could never be replaced (R-133 Decision 12: a refusal's remedy repairs what it names).
5. The step's failures are environment errors with `limen seat sweep` in `next` (`OWNER_NOT_ON_MAIN`,
   `OWNER_COMMIT_MISSING`, `OWNER_OFF_MAIN`, `OWNER_CONFLICT`, `OWNER_UNCOMMITTED`; `CHECKOUT_BEHIND` from the mover) and
   a transient `STATE_CHANGED`, as R-134's hold step (its Deviation 2): a sweep step's refusal would be an internal
   error after `stepFailure`.
6. The action checks the proposed ref before the "already on `main`" exit, so a commit made by hand on the agents'
   `main` (which publication holds as `owner-files`) is refused as no proposed change instead of exiting 0 with nothing
   recorded; the exit-0 line says whether the commit is recorded. Refusals beyond the ticket's list, each exit 1 with
   its remedy: a commit that changes no file (rule (1) alone covers an empty commit), a commit the clone lacks (the
   last run did not fetch it; Risk 2), and a project whose clone the first run has not made. A damaged record exits 4
   and names root's remedy (move it aside to a name that is no commit id, which the reader skips); a clone that is no
   folder exits 4.
7. The records are read through the record module's guarded reads (`folderThere`, `jobFolderFileStart`: the folder
   only as a folder, each record only as a regular file with one name, never through a link; R-052 Decision 8); names
   that are no full commit id, a write's temp among them, are skipped, and a record that names another commit than its
   file name is BAD_DATA. The writer makes the folder with `makeDurableFolder` under the umask of the copy's writer
   (`underWriterUmask`, which `writeBesideCopy` now uses too).
8. `limen replay` leaves an original that rule (3) covers (`left <sha12>: land-owner: an owner change, which only the
   seat sweep's owner step brings into main, by its record`): a recreated owner change would be a commit no record
   names, at which publication would stop, while the record still brings the original back through the owner step.
9. `test/registry.test.ts` needed no change: the new codes are environment failures, which no scan declares; AC-2 runs
   it (green).
10. A negative case of rule (3) passes at `HEAD`, where no rule covers an owner file, so each one in
    `test/project/coverage-rule.test.ts` stands beside its positive counterpart in the same test, as R-134's replay
    test does. `test/seat/land-owner.test.ts` runs the owner step in-process (with a local bare repository as GitHub
    and the channel's run and forced command), and `test/cli/sweep.test.ts` proves the sweep calls it.
11. The remedies of `HOLD_UNCOMMITTED` and `UNCOMMITTED_OVERLAP` name unstaging (`git restore --staged`), so they repair
    a staged change too; `UNCOMMITTED_OVERLAP` keeps its earlier sentence, which its test matches, and adds that one.
12. F1's line comes once, from the sweep whose earlier record moved `main` onto the change. A record whose change `main`
    has already when a sweep starts is left out silently, as a record whose commit `main` holds is (Change 3: run again,
    it does nothing), since records are never removed (z. 29) and a line at every sweep, each minute, would repeat for
    good. So a record the owner wrote after `main` already had its change gets no line at all. Its "done" test checks
    the paths, not a merge built and thrown away, so the step builds no tree for it at each sweep.
13. F1's check runs before the parent-on-`main` check, so a record whose change `main` has is done even when its parent
    left `main` (`OWNER_OFF_MAIN` before the fix); `due` makes the same choice, so the two agree.

## Tests run

Before the new tests, the existing ones of the touched modules (D-161 (a)):
- `node --test test/runtime/hold-step.test.ts test/project/coverage-rule.test.ts test/help.test.ts
  test/project/git.test.ts` → exit 0, 58 tests, 58 pass.

Mutation runs of the two mechanisms that change existing behaviour (each mutation undone after its run):
- `uncommittedOnMove` without `stagedAgainst`: `node --test --test-name-pattern="staged alone"
  test/runtime/hold-step.test.ts test/cli/replay.test.ts` → exit 1, 2 tests, 0 pass: replay gave `[4,
  'CHECKOUT_BEHIND', <main moved>]` against `[1, 'UNCOMMITTED_OVERLAP', <snapshot>]`; the hold step threw
  `CHECKOUT_BEHIND` ("Entry 'src/hand.ts' would be overwritten by merge") with `main` moved. Restored: exit 0, 2 pass.
- `ownerCovered`'s last line returning true: `node --test --test-name-pattern="land-owner merge that"
  test/project/coverage-rule.test.ts` → exit 1, 2 tests, 0 pass (the forged merge was the target, nothing blocked).
  Restored: `--test-name-pattern="land-owner"` → exit 0, 4 pass.

After the change:
- AC-1 `node --test test/seat/land-owner.test.ts test/runtime/owner-step.test.ts test/project/coverage-rule.test.ts`
  → exit 0, 54 tests, 54 pass.
- AC-2 `node --test test/help.test.ts test/registry.test.ts test/cli/sweep.test.ts test/seat/owner-channel.test.ts` →
  exit 0, 150 tests, 150 pass.
- AC-3 `node --test test/runtime/hold-step.test.ts test/cli/replay.test.ts` → exit 0, 30 tests, 30 pass.
- `node --test test/runtime/context-message.test.ts test/templates.test.ts test/references.test.ts
  test/project/published-copy.test.ts test/seat/units.test.ts` → exit 1 before the reference rewrite: the coordinator's
  reference file lacked the manual's new sentence. `node --test test/rewrite-references.ts` → exit 0, 90 tests, 90
  pass (rewrote `owner-facing-coordinator.md`, two lines; the coordinator's budget test passes).
- `node --test test/templates.test.ts test/references.test.ts test/project/published-copy.test.ts
  test/seat/units.test.ts test/structure.test.ts test/project/git.test.ts` → exit 0, 131 tests, 131 pass.
- The importers of the moved functions and the units: `node --test test/project/project-wake.test.ts
  test/cli/land-refusals.test.ts test/seat/deploy.test.ts test/seat/alerts.test.ts` → exit 0, 149 tests, 149 pass.
- `npx tsc --noEmit` → exit 0. `npx biome check --error-on-warnings .` → exit 1 at first (the formatter rewraps four
  files), then exit 0 (382 files) after `npx biome format --write` on them. `node adrian-rebuild/tools/check.mjs` →
  exit 0, 0 errors.
- The full gate was not run (D-161 (a)); the main session runs it and `fails-before.mjs`.

Review round 1 fixes (Decision 12), each test written and run before its fix:
- F1 before the fix: `node --test --test-name-pattern="whose change main has already" test/runtime/owner-step.test.ts`
  → exit 1, 2 tests, 0 pass. The first test: `main` was the empty merge (`brought the owner change <second> into main
  of <root> by its merge e63f2a0530f4`), not the first commit with `main of <root> has each file the owner change
  <second> changes as it has it already, so nothing moves`. The second test: `main` was that merge, not the first
  commit.
- F2 before the fix (with only `MAX_OUTPUT_BYTES` exported, so the test loads): `node --test
  --test-name-pattern="larger than its runner's output" test/seat/land-owner.test.ts` → exit 1, 1 test, 0 pass:
  `[4, false]` against `[1, false]`, stderr `git cat-file failed in the clone <state>/synchronizer.git: spawnSync git
  ENOBUFS`.
- After F2: `node --test --test-name-pattern="land-owner refuses" test/seat/land-owner.test.ts` → exit 0, 9 tests, 9
  pass.
- After F1: `node --test test/runtime/owner-step.test.ts test/seat/land-owner.test.ts` → exit 0, 30 tests, 30 pass.
- Mutation of F1's `due` check (made false, then undone): `node --test --test-name-pattern="needs nothing at the next
  owner step" test/runtime/owner-step.test.ts` → exit 1, 1 test, 0 pass (the next step said the line again). Undone:
  `--test-name-pattern="whose change main has already"` → exit 0, 2 tests, 2 pass.
- AC-1 `node --test test/seat/land-owner.test.ts test/runtime/owner-step.test.ts test/project/coverage-rule.test.ts`
  → exit 0, 57 tests, 57 pass.
- AC-2 `node --test test/help.test.ts test/registry.test.ts test/cli/sweep.test.ts test/seat/owner-channel.test.ts` →
  exit 0, 150 tests, 150 pass.
- AC-3 `node --test test/runtime/hold-step.test.ts test/cli/replay.test.ts` → exit 0, 30 tests, 30 pass.
- The other importers of `seat/program.ts`: `node --test test/seat/alerts.test.ts test/seat/main-watch.test.ts
  test/seat/coordinator.test.ts test/seat/github-setup.test.ts test/seat/engine-setup.test.ts test/seat/egress.test.ts`
  → exit 0, 207 tests, 207 pass.
- `npx tsc --noEmit` → exit 0. `npx biome check --error-on-warnings .` → exit 0 (382 files).
  `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors.
- The full gate was not run (D-161 (a)).

## Fails before

The main session's run (AC-4) after review round 1's fixes, after the gate (AC-5: `node adrian-rebuild/tools/gate.mjs
--out node_modules/.rebuild-review/R-135.gate` → exit 0, 2465 tests, 2465 pass, 514.2 s): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-135.fails` → exit 0: the same 8 files, 175
tests, 160 pass, 15 fail as before the fixes, since F1's and F2's tests are in `test/runtime/owner-step.test.ts` and
`test/seat/land-owner.test.ts`, which do not load at `3cf8814`. Before the fixes (gate 2462/2462, 513.0 s): at
`3cf8814` with the changed files under `test/` laid over it, the 8 test files fail (one run, exit 1): 175 tests, 160
pass, 15 fail.
- `test/runtime/owner-step.test.ts` and `test/seat/land-owner.test.ts` do not load (no `src/runtime/owner-step.ts`, no
  `src/project/main-move.ts`).
- `test/project/coverage-rule.test.ts`: rule (3)'s commit (covered by `land-owner` while it changes owner files alone),
  the owner step's merge onto a `main` that moved on, and the two forged merges (another owner file; the same file
  otherwise) are judged `owner-files`.
- `test/runtime/hold-step.test.ts` and `test/cli/replay.test.ts`: a change staged alone on a path the move changes
  (`HOLD_UNCOMMITTED`, `UNCOMMITTED_OVERLAP`) is met only after `main` moved; replay recreates an owner change a
  land-owner record covers.
- `test/seat/owner-channel.test.ts`: the forced command names `hold` alone; `refs/owner/proposed/limits` unknown.
- `test/cli/sweep.test.ts`: the owner step brings nothing into `main`.
- `test/help.test.ts`: the two golden helps and the docs' public section (the old `MODULES_HEADER`).

## Open points

1. Records are never removed (z. 29), so each sweep reads every record of a project and runs about two git calls per
   record whose commit is on `main`, and about six per record whose change `main` has without its commit (F1); with a
   few owner changes a year that stays small. Not measured.
2. An owner change the coordinator drops for good, whose files no newer owner change touches, keeps failing the owner
   step with its wait. The message names the remedy for a change prepared again; dropping one has no action of its
   own (R-069's `abandon` is for escalations), so root moves the record aside to a name that is no commit id, which
   the reader skips. Read from the code, not tested.
3. A coordinator that merges a `limen/owner/<name>` branch into `main` by hand puts a commit that publication holds as
   `owner-files` on `main`; `land-owner` of it then exits 0 with nothing recorded and names `hold`. After the hold,
   `land-owner` records it while its parent is still on `main`, and the owner step brings it back; otherwise the
   coordinator prepares it again. Read from the code, not tested.
4. `rev-parse --verify --quiet` exits 1 for an ambiguous 12-digit prefix as well, which the action words as "names no
   one commit"; the full id always resolves.
5. Review round 2, note 1 (no change, `review.md`): the owner step runs in the same sweep when the hold step failed
   (each step catches its own error), so Decision 8's order holds only when the hold step moves or waits. Publication
   still stops at the held commit, so nothing rides with the owner change; the next hold moves the merge aside, and the
   record, still due, is merged again onto the moved `main`.
6. Review round 2, note 2 (no change, for R-063's registry of limits, D-092): the action's 16 MiB bound
   (`MAX_OUTPUT_BYTES`, `seat/program.ts`) is a second size limit beside the 1,000 lines (`MAX_CONTEXT_LINES`); both are
   constants until R-063 brings the registry.

## Unmeasured

- The forced command over ssh with the account's login shell and no `STATE_DIRECTORY`: `land-owner` reading the clone
  at `/var/lib/limen-owner-channel` and writing the record beside the copy: `unmeasured`; no metric of
  `## Measurement` covers it; deployment step 5.24 checks it.
- Step 5.24 in a scratch project on the seat: a commit alone on `limen/owner/<name>`, the channel's next run, `ssh …
  land-owner`, the owner step under the real user timer, the publication, and the refusals of a wider change and of a
  too large owner file: `unmeasured`, step 5.24.
