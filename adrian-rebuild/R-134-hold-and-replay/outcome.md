<!-- PL: Wynik R-134 (noc 2–3.12, przy `163d338`; recenzja zamknięta po trzech rundach, bramka 2394/2394): akcja `hold` wymuszonego polecenia kanału właściciela zapisuje
rekord `<id>.hold` obok stanu, przebieg kanału pobiera gałęzie `limen/held/*`, krok wstrzymania sweepa (nowy
`src/runtime/hold-step.ts`) przenosi wstrzymany commit i wszystko po nim na gałąź held i cofa `main` do kopii przez
compare-and-swap i dwudrożny `read-tree`, a budzenie projektu (nowy `src/project/project-wake.ts`) dostarcza hook z nagłówkiem
z gita; `limen replay` (nowe `src/project/replaying.ts`) odtwarza pokryte commity z trailerem `replay` i sprawdzeniem
patch-id, `limen status` wymienia gałęzie held, a instalacja odmawia powłoki `nologin`. Decyzja 14 jest zrobiona: reguła
(1) nie pokrywa landu, którego commity zawierają wstrzymany commit (kanał bierze nazwy z własnych `refs/owner/held/*`,
`replay` z `limen/held/*`), a `limen land` odmawia takiego joba kodem `HELD_COMMIT`. Poprawki rundy 1 (F1–F6, Decyzja
15) są zrobione: ponowne sprawdzenie pod blokadą, pusta lista ścieżek, jedna funkcja `folderThere`, test zastąpienia
rekordu, log budzenia bez linku i podział testu. Poprawki rundy 2 (F7–F9, Decyzja 16) też: `liveJobs` czyta każdy wpis
`record.json`, także link, przez `readRecord` (BAD_DATA), krok wstrzymania sprawdza HEAD ponownie pod blokadą, a dwa
komentarze są równo zawinięte; uwaga rundy 3 (zmiana tylko w indeksie wykryta dopiero po ruchu `main`) jest otwartym
punktem 6, a dokumentacja mówi o niej wprost. -->
# R-134 outcome

## Done

1. The action `hold <project> <commit>` (Change 1, `seat/owner-channel.ts`): `ACTIONS` holds `hold` (`holdCommit`).
   It takes exactly two words (else exit 2), finds the project's state file among `copyStateFiles(input.copyFolder)` by
   its `project` (none: exit 1 naming the projects there and each state file that does not read; two: exit 1 naming
   both), and refuses with exit 1 unless the commit is 12 to 40 hex digits (`HELD_SHA`), the state's `blocked` is set,
   its full SHA starts with the commit, and its reason is `uncovered` or `owner-files`; `diverged` refuses with a `next`
   that asks a person to check GitHub's `main`. It writes `<id>.hold` beside the state file through
   `src/project/published-copy.ts` (`holdRecordPath`, `holdRecord`, `writeHoldRecord`): JSON `{ version: 1, project,
   sha (40 hex), at }`, validated by `holdRecordOf` (each field and none other, as the state file), mode 0644 under
   umask 0022 forced around the write. The same commit again exits 0 and writes nothing; another replaces the record. It
   prints `<project>: held <sha12> (<reason>); the next sweep with no job running moves it and every commit after it
   onto limen/held/<sha12>`. `readHoldRecord` refuses a damaged or too large record with `BAD_DATA`.
2. The held fetch (Change 2): the local fetch of the run takes `+refs/heads/limen/held/*:refs/owner/held/*` beside
   `+refs/heads/main:refs/owner/agents`, without `--prune`.
3. The hold step (Change 3, `src/runtime/hold-step.ts`, called in `sweepProject` after `endLeftoverScopes` and before
   `resumeAfterQuota`): nothing without a hold record, a commit the repository lacks, or one the copy holds; when the
   held commit H has left `main` and its held branch holds it, it only leaves the wake if none exists. Else (a) HEAD must
   be `refs/heads/main` with no `MERGE_HEAD` (`HOLD_NOT_ON_MAIN`); (b) under `jobsLock(root)`, a running or starting job
   (`liveJobs`, below) makes it the line `kept the hold of <sha12> in <root> for the next sweep: job <id>[ and N more]
   runs`; (c) the copy's SHA (`copiedCommit`) must be an ancestor of `main`'s tip (`HOLD_COPY_OFF_MAIN`) and
   `changedInCheckout` must name no path the move changes (`HOLD_UNCOMMITTED`), before anything moves; (d) the held
   branch at the tip: `createBranchOnce`, kept at the tip, moved forward by compare-and-swap (`moveBranch`) from an
   ancestor, else `HELD_BRANCH_TAKEN`; (e) `moveHead(root, tip, copy)` (a moved HEAD: `STATE_CHANGED`, transient, and the
   next sweep moves the branch on) and `followCommit(root, tip, copy)` (`CHECKOUT_BEHIND` with git's two commands when it
   cannot, after the wake is left); (f) `leaveProjectWake(root, "hold", H)`. It prints `moved <sha12> and every commit
   after it, <n> in all, onto limen/held/<sha12>; main of <root> is back at <copy12>`.
   The one predicate (Decision 8): `liveJobs(root, now)` in `src/job/migration.ts` (records through `jobFolderNames`
   and `readRecord`, `holdsProcesses || startingJob`, older folders by `oldJobLive`/`oldLabel`), which
   `seat/running-jobs.ts` now calls.
4. The project's wake (Change 4, `src/project/project-wake.ts`): `leaveProjectWake` makes
   `.limen/project-wakes/<kind>-<sha12>/` whole by one rename of a temporary sibling holding the regular file `wake`
   (`<kind> <40 hex>`), and returns false when the folder is there; `projectWakes` lists the wakes and names each entry
   that is no wake; `.limen/project-wakes` and each wake are taken only as folders (`lstat`), and `wake` only as a regular
   file with one name (`O_NOFOLLOW`, `fstat`). The table `KINDS` holds `hold`, whose header (`projectWakeHeader`) comes
   from git alone: the held commit, `limen/held/<sha12>`, the count of its commits not on `main`, `limen replay
   limen/held/<sha12>`; undefined while the branch is missing or does not hold the commit. `hook/wake.ts` delivers owed
   project wakes after `observeEach`, only when R-131's function holds (`coordinator`), as a `limen-wake` custom message
   through `claimDelivery` in the wake's folder (slot = the session id, family `_completion`); a wake whose branch is gone
   is not sent, is named once in its folder's `log`, and is not read again in the session; a limit end releases the claim
   (`releaseOwedClaim`) and writes no record.
5. `limen replay <branch>` (Change 5, `src/commands/replay.ts`, `src/project/replaying.ts`; registry object `project`,
   kind change, `irreversible`, after `migrate`): validate asks `registeredCoordinator` first, then the branch form
   (`BAD_HELD_BRANCH`, exit 2), the branch (`HELD_BRANCH_MISSING`), HEAD and `MERGE_HEAD` (`MAIN_NOT_CHECKED_OUT`); judges
   the branch's first-parent commits not reachable from `main`, oldest first, with `judgeCommits` against the copy's SHA
   and `landedMarkers(root)`; recreates each covered one in a temporary index in the system's temporary folder
   (`readTreeInto`, `applyToIndex` = `git apply --cached --whitespace=nowarn`, `indexTree`), its message with every
   `Limen-Command:` line of its last paragraph removed (`withoutCommandTrailers`) and `Limen-Command: replay <40 hex>`
   added (`withTrailer`, `git interpret-trailers` with explicit `--where end --if-exists add --if-missing add`), its
   author kept (`authorOf`, `commitTreeAs`, no hook); `REPLAY_CONFLICT` and `REPLAY_PATCH_ID` refuse with `next` the
   `limen ticket new` of a ticket for that change; uncovered and owner-file originals, one with an empty diff and one a
   commit of `main` not on the branch recreates already (trailer and patch-id, `doneOnMain`) are left and named;
   `UNCOMMITTED_OVERLAP` for an uncommitted or untracked file on a path the move changes, `next` the same replay. Apply
   checks the overlap again (`STATE_CHANGED` when it changed), `moveHead` once (`STATE_CHANGED`), `followCommit`
   (`CHECKOUT_BEHIND`). It prints `recreated <x> as <y>`, `left <x>: <why>` and where `main` is; run again, `nothing to
   recreate`, exit 0.
6. The coverage rule (Change 6): `ruleOf` has a replay branch after the owner-file, land and empty-path checks and before
   rule (2): one trailer `replay <40 hex>`, the original present (`commitsAmong`), the original covered by its own rule
   within `REPLAY_DEPTH` (8) replays, and equal `patchId`s. `CoveringRule` gains `replay`; exports `judgeCommits`,
   `commitDiff` (`diff-tree -p --binary --no-renames --no-ext-diff --no-textconv <first parent or empty tree> <commit>`),
   `patchId` (`patch-id --stable` on it), `replayTrailer`, `replayedFrom`, `withoutCommandTrailers`.
   Rule (1) takes the held commits (Decision 14 (a)): `Tips` gains the required `held`, the names of the held branches
   after their folder; `landCovered` skips a marker whose commits (`rev-list <sha> ^<from> ^<base>`) hold a commit that
   one of them names (`heldAmong`, exported: a commit whose first `HELD_DIGITS` (12, exported) hex digits are a name), so
   that marker covers nothing, in `judgeTips` and `judgeCommits` alike, while a marker that does not reach the held
   commit (T-22's B, whose land started at U) stays covered. The owner channel passes `keptHeldNames(clone)`, the names
   of its `refs/owner/held/*` (`for-each-ref --format=%(refname:lstrip=3)`), which it fetches forced and never prunes;
   `limen replay` passes `heldNames(root)` (new in `src/project/replaying.ts`), the names of `refs/heads/limen/held/*`.
7. `limen status` (Change 7): `heldLines` lists the root repository's `limen/held/*` branches under `Held commits
   (limen replay <branch> puts back the covered ones; a person deletes the branch):` (93 characters).
8. `seat/accounts.ts` (Change 8): `AccountEntry` gains `shell` (field 7 of passwd); `install --account` refuses a login
   shell whose base name is `nologin` or `false` (exit 1, `next` `as root: usermod --shell /bin/sh <account>, then node
   /opt/limen/seat/owner-channel.ts install --account <account>`) before it checks anything else of the seat.
9. Texts (Change 9): `docs/commands.md` (the held section of `limen status`, a new `### Replay held commits` with a
   sentence on a land that brought a held commit back, the `**Hold.**` paragraph and the step in `### Seat sweep`,
   `replay` among the commands of one shape, the generated list, `HELD_COMMIT` among land's refusals),
   `docs/seat/README.md` (the held fetch, the replay rule and a marker whose commits hold a held commit in **A run**, the
   action `hold` and its record in **The forced command**, `restrict,command="…"`, install steps 2, 4 and 5, the hold in
   **Sweep**),
   `templates/manual.md` (one sentence on a hold wake in Default loop step 4, source comment gains `T-22`; the
   coordinator's budget test passes), the golden help (`test/help.test.ts`) and the reference
   `test/runtime/context-message/owner-facing-coordinator.md` (rewritten, one line).
10. Tests (Change 10): new `test/cli/replay.test.ts` (13), `test/runtime/hold-step.test.ts` (11),
    `test/project/project-wake.test.ts` (6); `test/seat/owner-channel.test.ts` (+8: the record, its mode, run again, two
    refusal tests, the diverged refusal, the unknown project, the held fetch, the install's `nologin`/`false` refusal; the
    forced-command test now names `hold`; the fixture's owner account gets `/bin/sh`), `test/seat/accounts.test.ts` (the
    shell), `test/project/coverage-rule.test.ts` (+5), `test/hook/wake.test.ts` (+3), `test/cli/sweep.test.ts` (+2),
    `test/cli/status.test.ts` (+1), `test/cli/land-refusals.test.ts` (+1), `test/registry.test.ts`
    (`IRREVERSIBLE.replay`), `test/help.test.ts`, `test/structure.test.ts` (`JOB_FOLDER_READERS` loses
    `seat/running-jobs.ts`, which lists no job folder now). Decision 14's five, one mechanism each:
    - `test/project/coverage-rule.test.ts`: "a land whose commits hold a commit a held branch names covers nothing, so the
      walk stops at the held commit" (`judgeTips`), and "in the per-commit judgment a land whose commits hold a held
      commit covers none of them, and a land that does not stays covered" (`judgeCommits`: U and J uncovered, B `land`).
    - `test/cli/land-refusals.test.ts`: "HELD_COMMIT: land of a branch that reaches a commit a held branch names and main
      does not exits 1, names limen abandon and leaves the snapshot identical".
    - `test/cli/replay.test.ts`, end to end with the owner channel, `hold` and the sweep, and a done job whose branch
      started at B before the hold: "T-22: after the hold, a land of a job whose branch started after the held commit is
      refused and main stays at the copy", and "T-22: with the agents' held branch deleted, a land of a job whose branch
      started after the held commit does not get it published" (the land then passes; GitHub's `main` stays at A and
      the state's block names U, `uncovered`).
11. `limen land` refuses a branch that reaches a held commit (Change 11, Decision 14 (b), `src/job/landing.ts`): in
    validate, after `NOTHING_TO_LAND` and before the owner-file check, `checkHeldCommits` takes the held branches' names
    of the job's repository (`heldNames`) and refuses with `HELD_COMMIT` (exit 1) when `heldAmong(commitsNotIn(<tip>,
    HEAD), names)` is not empty: the message names each such commit with its held branch, says the land would bring it
    back, and asks to abandon the job (which keeps its work on a branch) and spawn a new job for its ticket on the
    current target; `next` is `limen abandon <full id>`. The read is a held fact (`view.hold`), so a hold that moves
    `main` between validate and the land's lock ends the land in `STATE_CHANGED`. Land's registry entry declares
    `HELD_COMMIT`; the registry's code, snapshot and success lists need no change, since the new code's test is named
    `HELD_COMMIT: …` and compares the shared snapshot.
12. Review round 1's fixes (`ticket.md` → Decision 15):
    - F1 (`src/runtime/hold-step.ts`): under `jobsLock(root)` the step reads `main`'s tip again and returns, doing
      nothing more, when the held commit is not on it or is on the copy; `move` takes that tip instead of reading its
      own. Test: "a hold step whose held commit another sweep moved off main while it waited for the jobs lock does
      nothing more" (a second sweep passes the outer checks, then a first one moves `main` before it takes the lock).
    - F2 (`src/project/git.ts`): `changedInCheckout(root, [])` returns no file. Test in `test/project/git.test.ts`:
      "the checkout's changed files among no path are none, though a tracked file is changed and another is untracked".
    - F3: one exported `folderThere` in `src/job/record.ts`, beside the guarded file reads (`jobFolderFileStart`);
      `src/project/handoff-archive.ts` and `src/project/project-wake.ts` import it and lose their copies, and
      `src/integrations/coordinator-refusals.ts` uses it for the writer's and the reader's check of `.limen/refusals`
      (the same rule, the same BAD_DATA text). No new file.
    - F4: test "hold of another blocked commit replaces the hold record with that commit" in
      `test/seat/owner-channel.test.ts` (the first held commit goes aside by hand, a second one blocks at the next run,
      and the hold of it writes a new record with its commit and time).
    - F5: `appendWakeLog(folder, line)` in `src/job/wake-delivery.ts` appends a wake's line to the folder's `log` only
      as a regular file with one name: `appendInPlaceSync` (new in `src/atomic-write.ts`, the one module that may open a
      file for writing) opens it with `O_NOFOLLOW` and `O_NONBLOCK` and hands the open file's status to a check before it
      writes; a link (ELOOP), a file of another kind and a second name are BAD_DATA, and nothing is written. The hook's
      line of a wake whose branch is gone (`hook/wake.ts`, `nameProjectWake`) and the two log lines of the claims
      (`claimDelivery`'s dropped duplicate, `recordUnconfirmed`'s attempt), which reach the same file when they serve a
      project's wake, use it. Tests: two in `test/hook/wake.test.ts` (a `log` link in a wake folder, for the gone branch
      and for an errored turn's attempt: the link's target stays) and one in `test/job/wake-delivery.test.ts` (a `log`
      with a second name).
    - F6: the test "hold refuses … for a commit the state does not name as blocked, or a short one" is two tests, one
      per refusal; the short one now also checks its own message ("is no commit of 12 to 40 hex digits").
13. Review round 2's fixes (`ticket.md` → Decision 16):
    - F7 (`src/job/migration.ts`): `liveJobs` takes a folder's record as present when any entry has its name
      (`lstatSync` with `throwIfNoEntry: false`, a link included) and then reads it through `readRecord`, whose
      `O_NOFOLLOW` open refuses a link with BAD_DATA, as `seat/running-jobs.ts` did at `HEAD`; a dangling `record.json`
      link no longer makes the folder an older one that is not live. Root's check (`seat/running-jobs.ts`) and the hold
      step both call `liveJobs`, so neither counts past such a job now. `folderLive` has the same `existsSync` read, but
      only `migrateProject` (`limen migrate`) calls it; neither the hold step nor root's check reaches it, so it is
      unchanged. Test: "BAD_DATA: a job folder whose record.json is a dangling link fails the hold step, naming the
      link, and nothing moves" (`test/runtime/hold-step.test.ts`).
    - F8 (`src/runtime/hold-step.ts`): the HEAD check is one function, `refuseOffMain` (`HOLD_NOT_ON_MAIN`), called
      before the lock as before and again under `jobsLock(root)` right after F1's re-check, so `moveHead` never moves a
      branch the checkout switched to while the step waited. Test: "HOLD_NOT_ON_MAIN: a checkout switched to another
      branch at main's tip while the hold step waited for the jobs lock fails it, and no branch moves" (`beforeLock`
      runs `git checkout -b elsewhere`).
    - F9: the doc comments of `sweepProject` (`src/runtime/sweeping.ts`) and of `seat/owner-channel.ts`'s header are
      wrapped evenly; no word changed.

## Deviations

Technical choices inside the ticket's direction, settled here:

1. `liveJobs` lives in `src/job/migration.ts`, beside `oldJobLive`, `oldLabel` and `folderLive` it uses (in
   `src/runtime/reap.ts` it would make an import cycle with the migration). `seat/running-jobs.ts` keeps its own
   `LimenError`s and wraps any other failure of the listing or of a record read as `unreadable(<jobs>)` (exit 4);
   before, only the listing's failure was wrapped.
2. The hold step's failures are environment errors (`HOLD_NOT_ON_MAIN`, `HOLD_COPY_OFF_MAIN`, `HOLD_UNCOMMITTED`,
   `HELD_BRANCH_TAKEN`, `CHECKOUT_BEHIND`, exit 4) and a transient `STATE_CHANGED` (exit 3), each with `next` `limen seat
   sweep`: a sweep's step failure goes through `stepFailure`, which turns a refusal into `REFUSED_AFTER_VALIDATE`. The
   HEAD check (a) runs before the lock, as the ticket orders (a) before (b).
3. The hold step takes a test injection point `beforeMove` (the D-029 pattern of `src/lock.ts`'s `pause`); Limen's
   callers never pass it.
4. After a project wake's limit end the hook sends no project wake in that session until `owedWakeDue` of the limit (in
   memory, no record): releasing the claim alone would resend the wake at the next tick and start a turn after every
   limit end. A new session sends it at its start.
5. "Named in the hook's log" is the wake folder's `log`, as a job wake's attempts are logged in the job folder; a wake
   whose branch no longer holds its commit is treated as one whose branch is missing; entries of
   `.limen/project-wakes` that are no wake, and a folder of them that is no folder, are named once in the chat.
6. `replay`'s codes: `BAD_HELD_BRANCH` (usage, exit 2), `HELD_BRANCH_MISSING` (`next` `limen status`),
   `MAIN_NOT_CHECKED_OUT` (`next` null: checking out `main` is no Limen command), `REPLAY_CONFLICT`, `REPLAY_PATCH_ID`,
   and land's `UNCOMMITTED_OVERLAP` reused. An original with an empty diff is left ("it changes no file"), since an empty
   commit has no patch-id and no rule but a land covers it; an `owner-files` original is left like an uncovered one.
7. When a commit's replay trailer does not hold up, `ruleOf` goes on to rule (2) and the temporary rule, so a replayed
   ticket-folder commit is judged as any commit of ticket folders.
8. `heldBranch`/`heldBranches` live in `src/project/replaying.ts` (the owner channel and `limen status` import them);
   the hold record's path is `holdRecordPath(state)` rather than a new `CopyLayout` field (no test of the layout changes);
   `copiedCommit(root)` reads the copy's commit from the link alone and throws `NO_PUBLISHED_COPY` without one.
9. The `REPLAY_PATCH_ID` test makes U change a file's mode and B delete the file: `git apply` needs exact context, so a
   text change that applies cleanly keeps its patch-id; a deletion of an executable file applied to the plain one (git
   warns) gives a `deleted file mode` line that the patch-id tells apart.
10. `project-wake.ts` had its own `folderThere`, a third copy of the folder-only check (`handoff-archive.ts`,
    `coordinator-refusals.ts`); review round 1's F3 made it one (Done 12).
11. Decision 14's held names are matched by equality with a commit's first 12 hex digits (`heldAmong`), not by a
    prefix of any length, so a name of another form (a ref a job made, `limen/held/a`, or a nested one) names no commit
    and cannot make every land cover nothing; `HELD_DIGITS` now lives in `src/project/coverage-rule.ts` and
    `src/project/replaying.ts` imports it (its `HELD_NAME` is built from it), so the form has one source.
12. Land's check reads the held branches of the job's repository, where it merges; the hold step and the owner channel
    act on the project's root repository, so a job of a workspace's child repository meets none. The code is
    `HELD_COMMIT`; `next` holds the one command, `limen abandon <id>`, and the new job for the ticket is in the message,
    since `next` is one Limen command (T-37).
13. The end-to-end tests plant the later job as a hand-written done record whose branch starts at B (as
    `test/cli/land-refusals.test.ts` plants jobs), and the second one deletes the agents' held branch by hand, as a job
    could.

Review round 1's fixes, technical choices inside Decision 15:

14. F1's test needs a second sweep that passed the outer checks to wait while a first one moves `main`, so the hold
    step takes a second test injection point, `beforeLock`, which runs after the outer checks and before the lock (the
    D-029 pattern of Deviation 3); Limen's callers never pass it. The re-check comes before the running-job check, so a
    commit another sweep moved gives no wait line either.
15. F3's module is `src/job/record.ts`: it holds the read rule of files in a folder a job can write
    (`jobFolderFileStart`, `readJobFile`), the three users already depend on it (`project-wake.ts` and
    `coordinator-refusals.ts` import it, `handoff-archive.ts` through `src/job/result.ts`), and `src/boundary.ts`, the
    other shared import, reads no file. In `coordinator-refusals.ts` the writer's folder check, built from the
    entry-kind helper it also uses for its file, is the same rule, so it uses `folderThere` too; the helper's branch
    for no entry, now reachable from no caller, is gone.
16. F5 needs the open file's status before the write, and the scan of `test/structure.test.ts` allows an open for
    writing only in `src/atomic-write.ts`, so the append is `appendInPlaceSync` there; its header names the log line as
    the one write in place. The log function sits in `src/job/wake-delivery.ts`, whose claims write the same file, and
    its two lines take it as well, so a job folder's `log` is no longer followed through a link by those two lines
    either (both are in place of a `catch` that already drops a failed log line). `appendLimenLog` of
    `src/job/record.ts`, which writes a job's own log and never a wake folder's, is unchanged.
17. The test of a second name (`test/job/wake-delivery.test.ts`) was written after F5's code; it fails when the check
    of the second name is taken out (a mutation run in `## Tests run`).

Review round 2's fixes, technical choices inside Decision 16:

18. F7's test runs the hold step, beside "T-22: the hold step waits while a job of the project runs", since `liveJobs`
    has no test file of its own and a new one would add a basename (Decision 13). Root's check takes the same predicate;
    a `LimenError` from it ends `runDeploy` with exit 5 ("internal error"), as at `HEAD`, and a deploy test would make
    that exit code a requirement, though this fix does not touch it.
19. F8's re-check comes after F1's, in the order of the checks before the lock (the held commit on `main`, then HEAD),
    so a held commit another sweep moved aside still ends the step with nothing more and no failure.

## Tests run

The first run's (before Decision 14):
- `node --test test/structure.test.ts`: exit 0, 81 pass. `node --test test/seat/deploy.test.ts
  test/seat/engine-setup.test.ts test/final-line.test.ts test/references.test.ts test/templates.test.ts
  test/runtime/context-message.test.ts test/project/published-copy.test.ts test/seat/alerts.test.ts`: exit 0, 260 pass.
- `node --test test/rewrite-references.ts`: exit 0, 90 pass (rewrote one line of `owner-facing-coordinator.md`).

Decision 14's tests, written first and run against the working tree before its change (each failed for its own
reason; the main session's `fails-before.mjs` run at `163d338` goes to `## Fails before`):
- `node --test --test-name-pattern="held commit" test/project/coverage-rule.test.ts`: exit 1, 2 tests, 0 pass. The walk
  gave `{ target: <J's commit>, blocked: undefined }` where `{ target: <base>, blocked: { sha: <U>, reason: 'uncovered'
  } }` was expected; the per-commit judgment gave U and J `'land'` where `'uncovered'` was expected.
- `node --test --test-name-pattern="HELD_COMMIT" test/cli/land-refusals.test.ts`: exit 1, 1 test, 0 pass: the land
  exited 0 with `{ class: 'ok', code: null, next: null }`, merged, and changed the snapshot.
- `node --test --test-name-pattern="started after the held commit" test/cli/replay.test.ts`: exit 1, 2 tests, 0 pass:
  the land exited 0 and moved `main` off A (`[0, null, <J>]` against `[1, 'HELD_COMMIT', <A>]`); with the held branch
  deleted, GitHub's `main` moved to J's commit with no block (`[<J>, undefined, undefined]` against `[<A>, <U>,
  'uncovered']`).

This run's, after Decision 14 (D-161 (a)):
- AC-1 `node --test test/cli/replay.test.ts test/runtime/hold-step.test.ts test/project/project-wake.test.ts`: exit 0,
  30 tests, 30 pass.
- AC-2 `node --test test/seat/owner-channel.test.ts test/seat/accounts.test.ts test/project/coverage-rule.test.ts
  test/cli/status.test.ts test/cli/land-refusals.test.ts`: exit 0, 128 tests, 128 pass; after a formatting-only change of
  `seat/owner-channel.ts`, `node --test test/seat/owner-channel.test.ts test/cli/replay.test.ts`: exit 0, 52 pass.
- AC-3 `node --test test/registry.test.ts test/help.test.ts test/cli/sweep.test.ts test/hook/wake.test.ts`: exit 0,
  149 tests, 149 pass.
- `node --test test/structure.test.ts test/cli/land.test.ts test/references.test.ts`: exit 0, 117 tests, 117 pass.
- `npx tsc --noEmit`: exit 0. `node adrian-rebuild/tools/check.mjs`: exit 0, 0 errors. `npx biome check
  --error-on-warnings .`: exit 0 (375 files).
- The full gate was not run (D-161 (a)); the main session runs it and `fails-before.mjs`.

Review round 1's fixes (Decision 15), each test written and run before its fix:
- F2: `node --test --test-name-pattern="among no path" test/project/git.test.ts` → exit 1, 1 test, 0 pass:
  `changedInCheckout(root, [])` gave `['README.md', 'notes.txt']` where `[]` was expected.
- F1, with only `beforeLock` added (no change of behaviour): `node --test --test-name-pattern="while it waited for the
  jobs lock" test/runtime/hold-step.test.ts` → exit 1, 1 test, 0 pass: the waiting sweep threw `HOLD_UNCOMMITTED`
  naming `.limen/jobs.lock, .limen/project-wakes/hold-<sha12>/wake` (F2's defect too). After F2, the same command →
  exit 1, 1 test, 0 pass: it threw `HELD_BRANCH_TAKEN` ("limen/held/<sha12> is at <tip>, which main's tip <copy> …
  does not hold"), the spurious failure of note 1.
- F5: `node --test --test-name-pattern="log link|log is a link" test/hook/wake.test.ts` → exit 1, 2 tests, 0 pass: the
  link's target gained `[limen <time>] the hold wake of <sha12> is not delivered: git no longer holds its branch` and,
  in the other test, `[limen <time>] wake turn errored, aborted or remained unconfirmed; unsuccessful wake attempt
  1/2`.
- F4 and F6 change no code, so their tests pass before and after: `node --test --test-name-pattern="^hold "
  test/seat/owner-channel.test.ts` → exit 0, 7 tests, 7 pass. Each fails on a mutation of `seat/owner-channel.ts`,
  undone after its run (each run with `--test-name-pattern` on that test's name): the same-commit check widened to
  any record (`earlier !== undefined`) → exit 1, the record kept the first commit and time; `HELD_SHA` widened to 7
  digits → exit 1, `[0, true]` against `[1, false]` for the short prefix; the prefix check switched off → exit 1, `[0,
  true]` against `[1, false]` for the other commit.
- The second name (Deviation 17): with `|| info.nlink > 1` taken out of `appendWakeLog`, `node --test
  --test-name-pattern="second name" test/job/wake-delivery.test.ts` → exit 1, 1 test, 0 pass ("Missing expected
  exception"); put back, exit 0.

After the fixes (D-161 (a)):
- `node --test test/runtime/hold-step.test.ts` → exit 0, 12 tests, 12 pass; `node --test --test-name-pattern="project's"
  test/hook/wake.test.ts` → exit 0, 5 tests, 5 pass.
- AC-1 with the git primitives: `node --test test/cli/replay.test.ts test/runtime/hold-step.test.ts
  test/project/project-wake.test.ts test/project/git.test.ts` → exit 0, 39 tests, 39 pass (AC-1's three files: 31).
- AC-2 `node --test test/seat/owner-channel.test.ts test/seat/accounts.test.ts test/project/coverage-rule.test.ts
  test/cli/status.test.ts test/cli/land-refusals.test.ts` → exit 0, 130 tests, 130 pass.
- AC-3 `node --test test/registry.test.ts test/help.test.ts test/cli/sweep.test.ts test/hook/wake.test.ts` → exit 0,
  151 tests, 151 pass.
- The other modules this round touched: `node --test test/atomic-write.test.ts test/cli/handoff-show.test.ts
  test/integrations/coordinator-refusals.test.ts test/job/record.test.ts test/job/wake-delivery.test.ts
  test/project/lanes.test.ts test/structure.test.ts` → exit 0, 187 tests, 187 pass (before the second-name test);
  `node --test test/job/wake-delivery.test.ts test/registry.test.ts` → exit 0, 40 tests, 40 pass (after it).
- `npx tsc --noEmit` → exit 0. `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors. `npx biome check
  --error-on-warnings .` → exit 0 (375 files).
- The full gate was not run (D-161 (a)).

Review round 2's fixes (Decision 16), each test written and run before its fix:
- F7: `node --test --test-name-pattern="dangling link" test/runtime/hold-step.test.ts` → exit 1, 1 test, 0 pass:
  "Missing expected rejection": the step finished, so `liveJobs` counted no job and threw nothing for the folder whose
  `record.json` is a link that names nothing. After the fix, the same command → exit 0, 1 test, 1 pass.
- F8: `node --test --test-name-pattern="switched to another branch" test/runtime/hold-step.test.ts` → exit 1, 1 test,
  0 pass: "Missing expected rejection": the step finished on the checkout that `beforeLock` switched to `elsewhere`
  (by the code, `moveHead`'s `update-ref HEAD` then moves `elsewhere`, not `main`). After the fix, the same command →
  exit 0, 1 test, 1 pass.
- F9 changes comments only; no test.

After the fixes (D-161 (a)):
- `node --test test/runtime/hold-step.test.ts` → exit 0, 14 tests, 14 pass (after the formatting below, again 14/14).
- Root's check and the migration module: `node --test test/seat/deploy.test.ts test/seat/engine-setup.test.ts
  test/runtime/reap.test.ts test/cli/migrate.test.ts` → exit 0, 112 tests, 112 pass.
- The step end to end, the owner channel and the scans: `node --test test/cli/sweep.test.ts test/cli/replay.test.ts
  test/seat/owner-channel.test.ts test/structure.test.ts test/references.test.ts` → exit 0, 195 tests, 195 pass.
- `npx tsc --noEmit` → exit 0. `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors. `npx biome check
  --error-on-warnings .` → exit 1 at first (the formatter joined the two new tests' expressions onto one line each),
  then exit 0 (375 files) after that formatting.
- The full gate was not run (D-161 (a)).

## Fails before

The main session's run (AC-4) after review round 2's fixes, after the gate (AC-5: `node adrian-rebuild/tools/gate.mjs
--out node_modules/.rebuild-review/R-134.gate` → exit 0, 2394 tests, 2394 pass, 501.7 s): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-134.fails` → exit 0: the same 15 files, 364
tests, 322 pass, 42 fail as after round 1's fixes, since F7's and F8's tests are in `test/runtime/hold-step.test.ts`,
which does not load at `163d338`. After round 1's fixes (gate 2392/2392, 510.3 s): at `163d338` with the
changed files under `test/` laid over it, the 15 test files fail (one run, exit 1): 364 tests, 322 pass, 42 fail: the
36 of the run before the fixes (below), with the split refusal test as two; F4's "hold of another blocked commit
replaces the hold record with that commit" (no action `hold`); F5's two hook tests (a wake folder whose `log` is a
link); F2's "the checkout's changed files among no path are none …" (`test/project/git.test.ts`: both files listed);
`test/job/wake-delivery.test.ts` does not load (its import of `appendWakeLog`, F5). F1's test is in
`test/runtime/hold-step.test.ts`, which does not load at `163d338`. Before the fixes, after the gate (2385/2385, 512.7
s): 13 test files, 351 tests, 315 pass, 36 fail:
- `test/project/coverage-rule.test.ts`, `test/project/project-wake.test.ts` and `test/runtime/hold-step.test.ts` do not
  load (their imports of `judgeCommits`, `heldAmong`, `src/project/project-wake.ts` and `src/runtime/hold-step.ts`).
- `test/cli/replay.test.ts`: all 13 (`limen replay` is an unknown command; the three T-22 end-to-end tests, the
  run-again and nothing-lost tests, `BAD_HELD_BRANCH`, `HELD_BRANCH_MISSING`, `MAIN_NOT_CHECKED_OUT`, `NOT_COORDINATOR`,
  `REPLAY_CONFLICT`, `REPLAY_PATCH_ID`, `UNCOMMITTED_OVERLAP`).
- `test/seat/owner-channel.test.ts`: the five `hold` tests and the record's mode (no action `hold`: exit 2), the held
  fetch (`refs/owner/held/<sha12>` unknown), the forced command's known actions, and the install's `nologin` refusal
  (exit 0 and every install step ran).
- `test/seat/accounts.test.ts`: the lookup gives no shell. `test/hook/wake.test.ts`: the three project-wake tests.
  `test/cli/sweep.test.ts`: the hold step moves nothing, and no wait line while a job runs. `test/cli/status.test.ts`:
  no held lines. `test/cli/land-refusals.test.ts`: `HELD_COMMIT` (the land merged). `test/registry.test.ts`: T-28 (3)'s
  irreversible list. `test/help.test.ts`: the two golden helps (no `replay` line).
- `test/structure.test.ts` passes at `163d338`: its change only drops `seat/running-jobs.ts` from `JOB_FOLDER_READERS`
  and rewords the list's comment, a guard that follows the move of the predicate (Deviation 1), no mechanism of its own.

## Open points

The first run's `BLOCKED` question (a land after the hold of a job that branched after U got U covered by rule (1) and
published) is settled by `ticket.md` → Decision 14 and done here (Done 6, 10, 11).

1. The three copies of `folderThere` are one since review round 1's F3 (Done 12, Deviation 15); nothing is left here.
2. Decision 14's open point: `limen land`'s merge is no compare-and-swap of HEAD (`git merge` onto the checked-out
   branch), so a hold step that moves `main` between land's validate and its merge lets that land bring U onto the copy;
   rule (1) (Decision 14 (a)) keeps it unpublished, as the second end-to-end test shows for a land that met no held
   branch. Land's check is a held fact, so the window is only between its re-check under the land's lock and `git
   merge`; the hold step takes `jobsLock(root)`, not the land's lock of the job, so the two do not exclude each other.
   Such a land is then on `main` with U; by the hold step's rules (Change 3 (d)) the next sweep moves the held branch
   forward to it and `main` back to the copy, and leaves no second wake, since the wake folder for U is there, and
   `replay` leaves the land as uncovered. This sequence is read from the code, not tested here.
3. Review round 1, note 6 (no change, `review.md`): `limen replay` stops at the first commit whose diff does not apply
   on `main` (`REPLAY_CONFLICT`, exit 1, `main` unchanged), and a run again stops there too, so the covered commits
   after it come back only through tickets. Change 5 prescribes it: validate refuses with `main` unchanged (T-38), and
   every commit stays on the held branch (z. 29).
4. Review round 1, note 7 (no change, `review.md`): `HOLD_UNCOMMITTED` and `HOLD_NOT_ON_MAIN` (exit 4) fail every
   sweep while the coordinator's checkout stays dirty on a path the move changes or off `main`, which can raise
   `limen status`'s "Sweep not working" (the service's last run failed). Change 3 makes them failures, so the state
   shows in `limen status` and is no silent wait; no wake tells the coordinator before the move, since the hold's wake
   is left only once `main` has moved.
5. Review round 2, note 2 (fix F8): the HEAD check under the jobs lock closes the wait for the lock; a person who
   switches the checkout's branch in the few git calls between that check and `moveHead` (the path check and the held
   branch) could still have that branch moved, since `update-ref HEAD` follows HEAD and no lock binds a person's git.
   Read from the code, not tested.
6. Review round 3's note (no change, D-092: the rounds of fixes are spent and no ticket rewrites this part): the check
   before the move, in the hold step and in `replay`, reads the worktree against the index (`changedInCheckout`), so a
   change staged in the index alone on a path the move changes is met only by `followCommit`'s two-way `read-tree`,
   after `moveHead`: the step or `replay` then fails with `CHECKOUT_BEHIND` (exit 4) with `main` moved and no file
   changed, where `git reset --keep` would refuse before moving. Nothing is lost (the held branch holds the tip; the
   hold's wake is left). The fix is small: check the index against HEAD on those paths too (`stagedAgainst`,
   `src/project/git.ts`). `docs/commands.md` (Seat sweep → **Hold.**, Replay held commits) says so now (the main
   session's text fix of round 3, D-053 (2)).

## Unmeasured

- The forced command over ssh with the account's `/bin/sh` login shell and the key's `restrict,command="…"`: OpenSSH
  running `hold` through the login shell, with no `CREDENTIALS_DIRECTORY` or `STATE_DIRECTORY`: `unmeasured`, deployment
  steps 5.1 and 5.15 check it.
- Step 5.15's recovery in a scratch project on the seat: a deliberate uncovered commit, the alert, `ssh … hold`, the
  sweep's move under the real user timer, `limen replay`, and the next publication: `unmeasured`, step 5.15.
- The hold wake in a live coordinator session under the bridge: delivered once as `limen-wake` after the context
  message, and its handling after a subscription-limit end: `unmeasured`, M-02 (the session file shows the wake as a
  custom message) and step 5.15.
