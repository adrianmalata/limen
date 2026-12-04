<!-- PL: Wynik R-065 (dzień 4.12, szkic implementera po rundzie poprawek 2). Nowe komendy `limen ticket start`,
`ticket drop "<why>"` i `ticket commit` przenoszą albo commitują folder jednego ticketu jednym commitem z trailerem
`Limen-Command:`, a tymczasowa reguła pokrycia D-182 (1) zniknęła; zamknięcie i drop piszą wygenerowany `outcome.md`,
land odmawia przed merge'em ticketu spoza `active/`, a spawn ticketu, którego ostatni commit na `main` nie jest w kopii
opublikowanej. Runda 1 poprawiła spawn naprawy, fikstury grupowe, `TICKET_MOVED`, testy wyścigu i `indexFollows`.
Runda 2: `ticket start` ticketu przeniesionego ręcznie z `planned/` do `active/` startuje z tego folderu jednym
commitem (więc `next` odmowy `TICKET_MOVED` działa), a zdanie manuala o folderze ticketu na `main` zgadza się z
krokiem 6. Stan: zamknięty po recenzji rundy 3 (PASS); bramka sesji głównej zielona (2833/2833, narzędzia 689/689), dwa
wystąpienia A-099 z rundy 2 zapisane jako dane dla R-161. -->

# R-065 outcome: ticket commands start, drop, commit; a generated outcome; land refuses a ticket it cannot close

## What was done

1. Commands (Change 1). `src/registry.ts` gains `ticket start`, `ticket drop` and `ticket commit`, each `change`,
   `irreversible`, one positional ticket number (`ids: ["ticket"]`); `ticket drop` takes `"why"` as a required text
   positional, as `stop`'s reason. `ticket done` gains `irreversible`. `src/commands/ticket.ts` holds the change
   commands and the new `src/commands/ticket-read.ts` the read command `ticket check`, so the entry of
   `MIXED_COMMAND_FILES` in `test/structure.test.ts` is gone (the map is empty; the read walk passes with the existing
   `READ_WAITS`). The group header stays; the summaries, each at most 100 characters:
   - `ticket new`: "write a ticket in planned/ with the next free number";
   - `ticket start`: "move a planned ticket to active/ in one commit, when its work begins";
   - `ticket drop`: "give up on a planned or active ticket: it moves to dropped/ with why, in one commit";
   - `ticket commit`: "commit a planned or active ticket's folder after an edit, once its ticket check passes";
   - `land` gains `--note <text>`: "at most 120 words the closed ticket's outcome.md ends with".
2. The domain (`src/spec/ticket-moves.ts`, new). `startOperation` is the one move from `planned/` to `active/` (R-067's
   spawn takes it); `dropOperation` moves a planned or active ticket to `dropped/<YYYY-MM>/`; `ticketCommitOperation`
   commits a ticket's folder. Each is a T-38 operation under the ticket-lanes lock that every close takes; validate
   holds the whole plan, so a change before the lock ends it in `STATE_CHANGED`.
   - Start: `started: <day>` through the one front-matter writer, NOW and PROVEN rendered, one commit
     `Start FNNN: <title>` with `Limen-Command: ticket start FNNN`.
   - Drop: `dropped: <day>`, the generated `outcome.md`, NOW and PROVEN, one commit `Drop FNNN: <why>` with
     `Limen-Command: ticket drop FNNN`.
   - Commit: the check of one ticket on the working-tree text, then one commit `Ticket FNNN: <title>` with
     `Limen-Command: ticket commit FNNN`, built in a temporary index from HEAD by `git add -A` of the ticket's folders
     alone; the checkout's own index then takes the commit's entries of those paths (`indexFollows`), and no file of
     the working tree changes. A folder in another lane than the one HEAD holds the ticket in refuses (`TICKET_MOVED`,
     fix round 1), so `startOperation` stays the one way to `active/`.
   - The moves share one machinery with the close in `src/spec/lanes.ts`: `LaneMove` (from, to, lane, date key, day,
     outcome), `commitMoves`, `moveEntries` (the old `closeEntries` widened) and `moveInPlace` (the workspace path).
     `withLanded` became `withDate(text, key, …)`. `commitOnHead` takes an optional `follow`.
   - A run again with nothing to do exits 0: `F002 is started already: <folder>`, `F001 is dropped already: <folder>`,
     `nothing to commit: <folder> is as HEAD holds it`.
   - Workspace with no Git: start and drop move the folder in place, as the close does; `ticket commit` refuses
     (`NOT_A_REPOSITORY`).
3. Codes and lines (Change 13, T-02; listed for gate 5.6, D-104). New:
   - `NO_TICKET` (refused, `next` null): `no ticket F009 in <root>/spec/features/: no folder F009-<slug> in planned/,
     active/, done/<month>/ or dropped/<month>/`; for a folder with no `ticket.md`, `the folder <path> of F002 holds no
     ticket.md, so it is no ticket`.
   - `TICKET_CLOSED` (refused, `next` null): `ticket F001 is closed in <folder>, and a ticket in done/ changes only by
     Limen's own commits; a new ticket (limen ticket new) takes more work`.
   - `NOT_A_REPOSITORY` (refused, `next` null): `<root> is no Git repository, so a ticket's folder has no commit to
     make; in a workspace Limen reads a ticket where it is`.
   - `OUTCOME_EXISTS` (refused, `next` `limen ticket commit FNNN`): `<folder>/outcome.md is already there, and Limen
     writes a ticket's outcome.md when it lands or is dropped; delete it, commit the ticket's folder with limen ticket
     commit FNNN, then run <again>`.
   - `TICKET_NOT_ACTIVE` (refused; `next` `limen ticket start FNNN` for a planned ticket, else null): `land refused: job
     <id> names tickets that are not in active/, so its close could not close them: F002 is in <folder>` (or `F002 has
     no ticket folder in spec/features/`), then `start it with limen ticket start F002, then run limen land <id>` or
     `land the job with --keep-open to close nothing, or name an active ticket`.
   - `BAD_NOTE` (refused, `next` null): `land --note takes 1 to 120 words for the closed ticket's outcome.md, and this
     note has <n> words; shorten it`.
   - `NOTE_WITHOUT_CLOSE` (refused, `next` the land without `--note`): `land --note goes into the outcome.md of the
     tickets the land closes, and this land closes none: --keep-open keeps its tickets open` (or `the job names no
     ticket`) `; land without the note`.
   - `TICKET_MOVED` (refused; `next` `limen ticket start FNNN` for a move from `planned/` to `active/`, else null; fix
     rounds 1 and 2): `ticket F002 is in <folder>, but HEAD holds it in <folder at HEAD>, and a ticket commit keeps a
     ticket in its lane; limen ticket start F002 commits the move with its started date, from where the folder is now`
     (for any other move: `; move it back to <folder at HEAD>; a ticket changes its lane only in a commit of limen
     ticket start, limen ticket drop or its close`).
   - `NO_TICKET` gains a line for a start (fix round 2): `the folder <path> of F002 holds no file Git sees, so no commit
     holds it`, for a folder in `active/` that HEAD lacks and whose files git ignores.
   - Reused: `TICKETS_UNCOMMITTED` now reads `uncommitted changes in <paths>; a ticket's folder commits with limen
     ticket commit FNNN, so commit them, then run <again>` (for the board alone: `the board changes in a land of a job,
     so move the edit aside`); for start and drop its `next` is `limen ticket commit FNNN` when the ticket's folder is
     the busy one. `TICKET_CHECK_FAILED` for `ticket commit` (`ticket F002 fails the ticket check, so nothing is
     committed:`, the lines, `fix the lines listed above`, `next` the same command) and spawn. `TICKET_NOT_PUBLISHED`
     at spawn (below; since fix round 1 its message says `changed in <sha12> on main`, the branch HEAD of the project's
     checkout names, where it said `on the spawn's base`). `REMOVED` for `--lane`.
   - Success lines: `started <folder> in <commit>; NOW and PROVEN regenerated`, `dropped <folder> in <commit>; NOW and
     PROVEN regenerated`, `committed <folder> in <commit>` (after the check's warnings), and the existing `kept
     <folder>: …` line for a folder that holds files git does not track.
4. Coverage (Change 5, `src/project/coverage-rule.ts`). `COMMANDS` gains `ticket start` and `ticket drop` (that
   ticket's folders in `planned/`, `active/` and, for a drop, `dropped/<month>/`, and `spec/build.md`) and `ticket
   commit` (that ticket's folders in `planned/` and `active/` alone). A command's predicate now takes the trailer's
   argument, so each covers only the folders of the number it names (`inTicketFolder`, whatever the slug).
   `coveredUntilTicketCommit` and the rule name `ticket-folders` are gone; a hand commit of ticket folders or the board
   is now `uncovered`.
5. The generated `outcome.md` (Change 6, new `src/spec/ticket-outcome.ts`): `# FNNN · <title>`, a blank line, then the
   fact lines: land `Landed: <day>, merge <sha12>, job <id>`, `Commits: <sha7> <subject>; …` from the record's
   `commits`, `Note: <text>`; `ticket done` `Landed: <day>`; `ticket drop` `Dropped: <day>`, `Why: <why>`. Every line
   is at most 100 characters. The close request (`CloseRequest.outcome`) writes it in the same commit as the move, and in
   place in a workspace. A planned or active folder that holds an `outcome.md` refuses land, `ticket done` and `ticket
   drop` before any change (`OUTCOME_EXISTS`).
6. Land (Change 7, `src/job/landing.ts`, `src/commands/land.ts`): the not-active refusal runs in `closingTickets`,
   before the merge; a job that names no ticket lands as before and prints `land: no active ticket for this job;
   nothing closed`; `--keep-open` closes nothing. The close's own validate after the merge runs the same check (a land
   run again after its merge never passes the merge's checks), where a refusal is `STATE_CHANGED`, as every refusal of
   the close there. `--note` is checked before anything is read (`BAD_NOTE`), and before the merge when no close would
   write it (`NOTE_WITHOUT_CLOSE`).
7. Spawn (Change 8, Decisions 7 and 8, `src/job/criteria.ts`): `copiedCriteria(place, ticket, again)` refuses
   `TICKET_NOT_PUBLISHED` (`next` the same spawn) unless the last commit that changed the ticket's folder on the
   plant's branch (`lastCommitOf`, new in `src/project/git.ts`, of HEAD of the project's checkout, which names `main`,
   the branch `ticket check` compares with; in a workspace with no Git, of `place.repository`) is the copy's commit or
   one of its ancestors; the message names both commits (12 hex digits) and the branch. Until fix round 1 it read the
   history of the spawn's base, which made every repair spawn refuse once the job's branch held a `review-N.md`
   (review round 1, blocking finding 1; Decision 8). It then runs `checkTicketText` on the copy's text: a fault of the fields refuses
   with `TICKET_CHECK_FAILED` (`next` null, the fix an edit), an `## Acceptance` fault alone keeps R-063's
   `ACCEPTANCE_INVALID`. `continue` and a review spawn are unchanged.
8. The one check of a ticket (Decision 7 (b)): `checkTicketText(path, text)` in `src/spec/ticket-check.ts`, on top of
   the new `ticketTextDiagnostics` of `src/spec/tickets.ts`. `landTicketCheck` runs it on each changed ticket and keeps
   only the checks that need the tree or the map: duplicate numbers and `touches:` places.
9. `ticket new --lane` (Change 9): a removed part of the schema with an `OLD_FLAGS` entry; `limen ticket new
   "<title>" --lane active` exits 2, `limen ticket new --lane was removed with tickets written straight into active/
   (R-065); limen ticket new writes a ticket in planned/, and limen ticket start with its number moves it to active/ in
   one commit`, `next` `limen ticket new '<title>'` (with `--touches` when given; `limen ticket new --help` without a
   title). `hook/communication.ts` loses `TICKET_NEW`'s pattern and `ACTIVE_LANE`: a limen call writes a ticket when its
   words (`callWords`, new in `src/job/session-commands.ts`) are `ticket new` and the rest parse by the registry's entry
   (`tryParse`).
10. Front matter (Change 10): `TICKET_KEYS` gains `started` and `dropped`; the reader checks both as dates, and
    `dropped` outside `dropped/` is `ticket.bad-field`.
11. `limen init` (Change 11) no longer copies the outcome template; `templates/spec/features/_template/outcome.md` is
    removed with `git rm`. Both runs of `limen migrate` name each `outcome.md` in a planned or active folder:
    `outcome: <path>: Limen writes a ticket's outcome.md when it lands or is dropped, so its close refuses while this
    file is there; delete it, then run limen ticket commit FNNN`.
12. R-061's review fixes (Change 12): the two comments of `src/spec/ticket-folders.ts` name `src/spec/lanes.ts`; a test
    shows a job token `f1234567` does not raise `ticket new`'s number.
13. Texts (Change 13): `templates/manual.md` (Project files, Default loop steps 1, 2 and 7, Own work; the markers
    `removed by R-065 (A-070)` gone, `:122` now `removed by R-157 (T-34), removed by R-159 (A-031)`),
    `templates/worker.md` (`removed by R-066 (A-072)`, no `--lane`), `templates/registers/specs.md` (the outcome
    sentence), `templates/modules/group/manual.md` (commit the ticket with `limen ticket commit`), `docs/commands.md`
    (generated sections, the tickets and land prose, the migrate report), `docs/jobs.md`, `docs/seat/README.md` (the
    coverage rule). The six context-message references were rewritten with `test/rewrite-references.ts`; the
    coordinator's grew by 378 bytes, the worker's and keeper's shrank; T-09's budget test stays green.

## Fix round 1 (`review.md` → Round 1; `ticket.md` → Decisions (8) and (9))

1. Decision 8 (blocking finding 1). `copiedCriteria` reads the ticket folder's last commit on HEAD of the project's
   checkout (`main`), not on the spawn's base, whose parameter is gone; a job branch's own commits in its ticket folder
   reach `main` only at land. Two tests in `test/cli/spawn.test.ts`: "a repair spawn on a job's branch whose ticket
   folder holds a committed review file starts its job" (the reviewer's probe, made a test) and "TICKET_NOT_PUBLISHED: a
   spawn on a branch older than the ticket's newest commit on main exits 1 while the copy lacks that commit, and leaves
   the snapshot identical". The comments of `taskCriteria` (`src/job/spawning.ts`), `TICKET_CRITERIA`
   (`src/registry.ts`) and `lastCommitOf` (`src/project/git.ts`) say `main`.
2. `docs/picture.md:24` (blocking finding 2): `limen ticket new "what becomes true" [--touches id,id]`, which writes
   the ticket under `spec/features/planned/`; `limen ticket start FNNN` moves it to `active/` in one commit. "The
   default lane is planned." is gone.
3. The gate's four failures (blocking finding 4), each a group spawn refused by Change 8 or by the spawn's ticket
   check; no assertion changed (z. 17):
   - `test/group-extensions.test.ts:94`, `:148`, `:184` (`TICKET_NOT_PUBLISHED`): the fixture commits the group packet
     in the ticket's folder (`spec/features/active/F001-demo/group/`) on `main` after the plant's publication, so the
     folder's last commit on `main` is one the copy lacks, with Decision 8 as before it. The fixture now calls
     `republish` after that commit, as the fixture of `test/s8-groups.test.ts` does.
   - `test/s8-groups.test.ts:251` (`TICKET_CHECK_FAILED`): the ticket `F002-rounds` had no front matter, which the
     ticket check refuses; it now opens with the front matter `ticket new` writes (`opened: 2026-12-04`).
   Both files whole: 5 of 5 and 7 of 7 pass.
4. Note 5. `ticket commit` refuses a folder whose lane differs from the one HEAD holds the ticket in (`TICKET_MOVED`,
   above), naming both folders, with `next` `limen ticket start FNNN` for a move from `planned/` to `active/`; a rename
   inside one lane is still committed whole. The registry declares the code, and `docs/commands.md` names it. Test:
   "TICKET_MOVED: ticket commit of a planned ticket moved to active/ by hand exits 1, names both folders and ticket
   start in next, and leaves the snapshot identical" (`test/cli/ticket.test.ts`).
5. Note 6. Three race tests in `test/operation.test.ts`, beside those of `ticket done` and spawn: a start whose HEAD
   moved, a drop whose ticket was committed again, and a commit whose folder gained a file, each between validate and
   apply: `STATE_CHANGED`, class `transient` (exit 3), `next` the same command, the snapshot identical. They pass with
   no change of code: each operation already held its plan (T-38 (2)).
6. Note 7. `indexFollows` reads the removed paths' entries from the checkout's own index (`ls-files -s`) and writes
   each with mode 0 and a zero id as long as the entry's own id, 64 hex digits in a SHA-256 repository; a path neither
   in the commit nor in the index gets no line. Test: "the index follows a commit that removes a path in a sha256
   repository, and the checkout is clean", with its SHA-1 twin (`test/project/git.test.ts`).
7. Note 9, the hook's load time, no change of design. Method: `git archive HEAD hook src templates package.json
   tsconfig.json` and a copy of the same paths of the working tree, both in one folder of the OS temporary directory;
   per tree 10 fresh `node` processes (v26.13.1, this laptop under WSL2), interleaved, each timing one `await import()`
   of `hook/communication.ts` with `performance.now()`. Median of 10: `HEAD` 152.5 ms (144.3 to 189.4), the tree
   333.4 ms (314.8 to 392.2), so +180.9 ms, about 2.2 times; a first run with the tree read in place gave 149.7 and
   328.8 ms. Files the import loads, the hook's own included (a `load` hook of `node:module`): 51 at `HEAD`, 162 in the
   tree. The cost is paid once per Pi process that loads the hook, at its start.
8. Note 10. The comment lines `src/project/coverage-rule.ts:7` (163 columns) and `src/spec/ticket-folders.ts:111`
   (128) are rewrapped within 120 columns, with the lines of their paragraphs.

## Fix round 2 (`review.md` → Round 2; `ticket.md` → Decisions (10))

1. Note 2, Decisions (10) 1. `ticket start FNNN` on a ticket the checkout holds in `active/` while HEAD holds it in
   `planned/` (a hand move) starts it from that folder (`activeStart`, `src/spec/ticket-moves.ts`): `started:`, NOW and
   PROVEN, one commit `Start FNNN: <title>` with `Limen-Command: ticket start FNNN`, as from `planned/`, so
   `TICKET_MOVED`'s `next` does what it names. The commit (`commitHandMove`, `src/spec/lanes.ts`, beside
   `commitMoves`) takes the folder's files as the checkout holds them and drops HEAD's `planned/` folder
   (`addFoldersToIndex` in the temporary index, as `ticket commit`), then writes the date into `ticket.md` and renders
   the board (`boardEntries`, split from `moveEntries`). The checkout follows from the tree of the folder as it held
   it: its index takes the folders' files from that tree (`indexFollows`), then `followCommit` brings the date and the
   board, so git refuses to overwrite a file changed since the checks, as after any move, and the checkout ends clean.
   Validate holds the two folders' uncommitted files (`MovePlan.byHand`, `folderChanges`), so an edit before the lock
   ends in `STATE_CHANGED` (the runner's re-check; no race test of its own). `F002 is started already` is now only for a ticket HEAD holds in `active/` (or any in a
   workspace with no Git). `TICKET_MOVED`'s message no longer asks to move the folder back first (above). Tests in
   `test/cli/ticket.test.ts`: "ticket start, the next of ticket commit's refusal of a planned ticket moved to active/ by
   hand, starts it from that folder in one commit with its started date, NOW and its trailer" (the hand move, then the
   `next`, read from the refusal's final line and run; the refusal's text no longer says "move it back") and
   "TICKET_CHECK_FAILED: ticket start of a planned ticket moved to active/ by hand, its ## Acceptance edited to an
   untyped line, exits 1, names the line, and leaves the snapshot identical". The comments of `src/registry.ts` (`ticket
   start`'s refusals) and `docs/commands.md` (the tickets prose) say so.
2. Note 3, Decisions (10) 2. `templates/manual.md:28` is one sentence that agrees with step 6: "Change a ticket's folder
   on `main` only through the `limen ticket` commands, such as `limen ticket commit FNNN` after an edit, and through
   `limen land <id>`, which brings the `review-N.md` that step 6 commits on the candidate branch, because the owner
   channel publishes no hand commit of a ticket on `main`, and a spawn reads a ticket only once it is published."
   `test/rewrite-references.ts` rewrote the coordinator's reference (`owner-facing-coordinator.md`), which is now 473
   bytes over `HEAD`'s (378 after fix round 1); T-09's budget tests pass.
3. Two occurrences of A-099 in round 2 (`review.md` → Round 2, blocking finding 1; D-218, ticket R-161), both
   `WRAPPER_NOT_READY` of a detached wrapper's handshake under load: the gate's `test/cli/land.test.ts:497` ("detached
   wrapper did not start (it ended with SIGKILL)") and the reviewer's own AC-1 run beside the gate,
   `test/cli/land.test.ts:695` (SIGTERM). The gate ran 1886 s instead of about 780 s while the review ran its tests
   beside it; both tests pass alone. The handshake (`waitForHandshake`, `src/job/spawning.ts:1061`) is code this ticket
   does not change: its diff of that file is `taskCriteria`'s comment and its call of `copiedCriteria`. Not run again for
   a green gate (D-029, z. 17); the main session's next gate runs after this round with nothing beside it, and Adrian
   decides.

## Proof

The main session's runs of the final tree (nothing beside them; D-220 (6)):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-065.gate` → exit 0: product 2833 of 2833
  in 1107.5 s, tools 689 of 689.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-065.fails` → exit 0 (below).
- The gates before it: round 1, product 2819 of 2823, exit 1 (the four group fixtures, fixed in Fix round 1); round 2,
  product 2830 of 2831, exit 1, the one failure an A-099 occurrence (`review.md` → Round 2), not run again (D-029).

Draft by the implementer (D-161 (a)):

Fix round 2, after its last change (each run alone, nothing beside it):
- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings .` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- AC-1 as written, with `--test-concurrency=4` → exit 0, tests 206, pass 206, fail 0 (204 of fix round 1 and the two
  new tests); one formatting fix of Biome in `unseenRefusal` came during that run, which changes no behaviour.
- AC-2 as written, with `--test-concurrency=4` → exit 0, tests 321, pass 321, fail 0 (`test/templates.test.ts` reads
  the manual).
- `node --test test/rewrite-references.ts` → exit 0, tests 99, pass 99 (it rewrote the coordinator's reference);
  `node --test test/runtime/context-message.test.ts` → exit 0, tests 56, pass 56, the T-09 budget tests among them.
- The other test files of the changed modules (`src/spec/lanes.ts`, `src/spec/ticket-moves.ts`): `node --test
  --test-concurrency=4 test/operation.test.ts test/project/lanes.test.ts test/spec/ticket-migration.test.ts
  test/job/landing.test.ts test/s6-keeper.test.ts test/cli/stats.test.ts` → exit 0, tests 97, pass 97, fail 0.
- AC-6: `git grep -n -e 'coveredUntilTicketCommit' -e 'ACTIVE_LANE' -e 'removed by R-065' -- src hook templates` →
  exit 1.
- Probes outside the repository, not kept (observed): a scratch test with the plant fixture ran `ticket start` after a
  hand move by `git mv` (staged), after a plain move with an edited and an added file, and after a move to another
  slug, each beside a staged file of another session: exit 0, one `Start F002` commit, the staged file still staged
  and the checkout otherwise clean. A start of a folder in `active/` that HEAD lacks → `TICKETS_UNCOMMITTED`, `next`
  `limen ticket commit F005`; of one moved by hand out of `done/` → `TICKET_CLOSED`; of a hand move with the board
  edited → `TICKETS_UNCOMMITTED`, `next` the same start; each with the snapshot identical.

Fix round 1, after its last change:
- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings .` → exit 0 (409 files); `npx biome check --error-on-warnings adrian-rebuild`
  → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors".
- AC-6: `git grep -n -e 'coveredUntilTicketCommit' -e 'ACTIVE_LANE' -e 'removed by R-065' -- src hook templates` →
  exit 1.
- AC-1 as written, with `--test-concurrency=4` → exit 0, tests 204, pass 204, fail 0.
- AC-2 as written, with `--test-concurrency=4` → exit 0, tests 321, pass 321, fail 0.
- `node --test test/group-extensions.test.ts` → exit 0, tests 5, pass 5; `node --test test/s8-groups.test.ts` → exit
  0, tests 7, pass 7 (each file whole, the two run side by side).
- `node --test --test-concurrency=4 test/operation.test.ts test/cli/continue.test.ts test/s1-spawn.test.ts
  test/job/spawning.test.ts test/project/published-copy.test.ts test/cli/workspace.test.ts test/project/lanes.test.ts
  test/project/git.test.ts` → exit 0, tests 129, pass 129, fail 0.
- After Biome's formatting of `src/job/criteria.ts` and `test/cli/spawn.test.ts` (one statement each, after the AC-1
  run had started): `node --test --test-name-pattern="repair spawn on a job's branch|TICKET_NOT_PUBLISHED|
  TICKET_CHECK_FAILED" test/cli/spawn.test.ts` → tests 5, pass 5.

The first round's runs:

- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings .` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0.
- `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6: `git grep -n -e 'coveredUntilTicketCommit' -e 'ACTIVE_LANE' -e 'removed by R-065' -- src hook templates` →
  exit 1.
- AC-1 as written (`node --test test/cli/ticket.test.ts test/project/coverage-rule.test.ts test/cli/land.test.ts
  test/cli/land-refusals.test.ts test/cli/spawn.test.ts`) → exit 0, tests 200, pass 200, fail 0; then one more test of
  `test/cli/ticket.test.ts` (the coverage of the three commands' own commits) → 1/1.
- AC-2 as written (`node --test test/hook/communication.test.ts test/registry.test.ts test/structure.test.ts
  test/help.test.ts test/templates.test.ts test/cli/migrate.test.ts test/cli/init.test.ts test/spec/front-matter.test.ts`)
  → exit 0, tests 321, pass 321, fail 0.
- Other scope runs: `test/cli/keeper.test.ts test/s6-keeper.test.ts test/u1-ticket-diagnostics.test.ts
  test/cli/picture.test.ts test/spec/ticket-migration.test.ts test/spec/imports.test.ts test/cli/workspace.test.ts
  test/job/session-commands.test.ts test/job/spawning.test.ts test/project/published-copy.test.ts test/outcome.test.ts
  test/final-line.test.ts` → exit 0, 172/172; `test/cli/sweep.test.ts test/s2-herdr.test.ts test/cli/stats.test.ts
  test/cli/abandon.test.ts` → exit 0, 113/113; `test/cli/continue.test.ts test/s1-spawn.test.ts test/operation.test.ts
  test/job/landing.test.ts test/project/lanes.test.ts test/cli/old-names.test.ts test/parser.test.ts
  test/cli/replay.test.ts test/seat/owner-channel.test.ts test/spec/ticket-outcome.test.ts` passed in the batches
  above; `node --test test/rewrite-references.ts` → 99/99.
- `node --test --test-concurrency=2 test/runtime/context-message.test.ts test/job/group-packet.test.ts
  test/cli/github.test.ts` → exit 1, tests 138, pass 113, fail 25: every failure is a `github poll` or `github work`
  test of `test/cli/github.test.ts` with `unsafe owner or permissions on /tmp` (`GITHUB_CONFIG`, exit 4). That run
  had `TMPDIR=/tmp`, mode 1777, and `privatePath` (`src/integrations/github-poller.ts:245`) refuses any ancestor of
  the poller's state that a group or others may write; the gate gives every run a private `TMPDIR` (D-001,
  `adrian-rebuild/tools/gate-env.mjs`). The change touches no file under `src/integrations/`. Not run again (D-029);
  the main session's gate runs them in its environment. The other two files passed.

## Fails before

The tests were written before the code. The implementer's run of the main session's tool, `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-065.implementer.fails`, after the change →
exit 0: the new and changed test files at `HEAD` (`18d53216`) in the gate's environment, tests 581, pass 523, fail 58.
Every failure is a new or changed test of this ticket:

- `test/spec/ticket-outcome.test.ts` fails at load: `Cannot find module '…/src/spec/ticket-outcome.ts'`.
- `test/cli/ticket.test.ts`: each new test of `ticket start`, `ticket drop` and `ticket commit`, their codes, the
  workspace and the coverage of their commits (`limen ticket start` and the others are unknown commands at `HEAD`);
  `REMOVED: ticket new --lane active …` (the old form wrote an active ticket); the two `OUTCOME_EXISTS`, `ticket done
  writes the closed ticket's outcome.md …` and `HOOK_REJECTED: ticket done …` (no `outcome.md` in the commit).
- `test/cli/land.test.ts`: the outcome and `--note` tests; `test/cli/land-refusals.test.ts`: `TICKET_NOT_ACTIVE`
  (at `HEAD` the land merged and exited 0: `actual: [ 0, { class: 'ok', … } ]`), `OUTCOME_EXISTS`, `BAD_NOTE`,
  `NOTE_WITHOUT_CLOSE`.
- `test/cli/spawn.test.ts`: `TICKET_NOT_PUBLISHED: … changed on main after the published copy's commit` and
  `TICKET_CHECK_FAILED: a spawn …` (both spawns started a job at `HEAD`), and the reference context message (the
  manual's text).
- `test/project/coverage-rule.test.ts`: the new trailer tests, the hand commit held as uncovered, and the three tests
  that expected the temporary rule (`ticket-folders` at `HEAD`); `test/project/lanes.test.ts`: the close's commit
  without `outcome.md`.
- `test/hook/communication.test.ts`: `H-12: a Bash limen ticket new with no title, or with --help, …` (the text
  pattern appended the vision).
- `test/structure.test.ts`: the two T-04 read-walk tests with the empty `MIXED_COMMAND_FILES`, which at `HEAD` find
  `ticket check` reaching `src/runtime/pruning.ts`'s locks and `src/runtime/reap.ts`'s wait through the change
  commands of `src/commands/ticket.ts`.
- `test/registry.test.ts` (ids, irreversible entries), `test/help.test.ts` and `test/parser.test.ts` (golden help and
  usage lines), `test/cli/init.test.ts` (the outcome template), `test/cli/migrate.test.ts` (the outcome lines),
  `test/spec/front-matter.test.ts` (`started`, `dropped`).

Passing at `HEAD`, as designed: the series trim test (Change 12 adds a test of existing code), the `kept` test of
`ticket done`, and R-063's changed test whose later edit is no longer committed.

Fix round 1: each new test was written before its fix and run on the tree before it (the first round's work in
place):
- Decision 8: `node --test --test-name-pattern="repair spawn on a job's branch|spawn on a branch older than"
  test/cli/spawn.test.ts` → exit 1, both fail. The repair spawn: `Error: spawn failed (1): ticket
  spec/features/active/F002-typed/ticket.md changed in eeec29547ce8 on the spawn's base, which the published copy of
  main at 1e32df165e34 does not hold yet, …`; the older branch: `actual: [ 0, { class: 'ok', code: null, next: null,
  ids: [Object] }, false, …` (the spawn started a job). After: both pass.
- `node --test --test-name-pattern="TICKET_MOVED" test/cli/ticket.test.ts` → exit 1: `actual: [ 0, { class: 'ok',
  code: null, next: null, ids: [Object] }, false, …` (the hand move was committed). After: passes.
- `node --test --test-name-pattern="the index follows" test/project/git.test.ts` → exit 1, the SHA-1 test passes and
  the SHA-256 one fails: `Error [LimenError]: fatal: malformed index info 0
  0000000000000000000000000000000000000000	notes.txt`. After: both pass.
- The three race tests passed at once (Fix round 1, 5): they test T-38 (2), which the operations already held.
- At `HEAD` (`18d53216`), for the main session's `fails-before.mjs`: `test/operation.test.ts` and
  `test/project/git.test.ts` fail at load (`src/spec/ticket-moves.ts` and the export `indexFollows` are missing there),
  the older-branch and `TICKET_MOVED` tests fail (no Change 8, no `ticket commit`), and the repair spawn test passes,
  as designed: `HEAD` has no Change 8 to refuse it. The group fixtures' edits fail no test at `HEAD`; their failing
  runs are the main session's gate of round 1 (`review.md`).

The main session's run of round 2, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-065.fails` after fix round 1 → exit 0: tests 598 at `HEAD`, pass 536, fail 62, every
failure a new or changed test of this ticket (`review.md` → Round 2); the 21 files that fail at `HEAD`:
`test/cli/init.test.ts`, `test/cli/land-refusals.test.ts`, `test/cli/land.test.ts`, `test/cli/migrate.test.ts`,
`test/cli/old-names.test.ts`, `test/cli/spawn.test.ts`, `test/cli/ticket.test.ts`, `test/group-extensions.test.ts`,
`test/help.test.ts`, `test/hook/communication.test.ts`, `test/job/landing.test.ts`, `test/operation.test.ts`,
`test/parser.test.ts`, `test/project/coverage-rule.test.ts`, `test/project/git.test.ts`, `test/project/lanes.test.ts`,
`test/registry.test.ts`, `test/s8-groups.test.ts`, `test/spec/front-matter.test.ts`, `test/structure.test.ts` and
`test/spec/ticket-outcome.test.ts`.

Fix round 2: the new test was written before its fix and run on the tree of fix round 1:
`node --test --test-name-pattern="next of ticket commit's refusal|TICKET_MOVED" test/cli/ticket.test.ts` → exit 1,
tests 2, pass 1 (`TICKET_MOVED: ticket commit …`), fail 1, the new test:

```
  + actual - expected
    [
      'limen ticket start F002',
  +   true,
  -   false,
      0,
      {
        class: 'ok',
        code: null,
  -     ids: {
  -       ticket: 'F002'
  -     },
        next: null
      },
  +   'F002: a planned ticket',
  +   'A\tspec/features/planned/F002-next/notes.md\n' +
  +     'A\tspec/features/planned/F002-next/ticket.md',
  +   false,
  +   false,
  +   'D spec/features/planned/F002-next/notes.md\n' +
  +     ' D spec/features/planned/F002-next/ticket.md\n' +
  +     '?? spec/features/active/F002-next/'
  -   'Start F002: The next ticket is planned\n\nLimen-Command: ticket start F002',
  …
```

The refusal's text said "move it back", and the `next` exited 0 with `F002 is started already` and no commit. After
the fix both pass. The `TICKET_CHECK_FAILED` test of a hand-moved start was written after the fix and not run before
it. At `HEAD` both new tests fail, since `limen ticket start` is no command there (the main session's
`fails-before.mjs` run checks it).

The main session's run of the final tree, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-065.fails` → exit 0: tests 600 at `HEAD`, pass 536, fail 64, every failure a new or
changed test of this ticket, the two new tests of Fix round 2 among them (`test/cli/ticket.test.ts:901`, `next` is
`limen ticket --help` at `HEAD`; `:944`, `UNKNOWN_COMMAND "start"`); the same 21 files as in round 2.

## Deviations from the ticket, and decisions

1. `ticket commit` takes the folders of the number both from the checkout and from HEAD, so a folder renamed by hand
   inside its lane is committed whole instead of leaving a second folder of the number in HEAD; two open folders of
   one number in the checkout refuse (`TICKET_CHECK_FAILED`, a duplicate line). Category A (D-054 (2) (b)). Since fix
   round 1 a folder whose lane differs from the one HEAD holds it in refuses instead (`TICKET_MOVED`, Decisions (9) 4).
2. `ticket commit` brings only the checkout's index to its commit (`indexFollows`), not `followCommit`: the commit is
   made of the checkout's own files, and a two-way read-tree refuses an untracked file it would add, which is the main
   case (`ticket new`, then `ticket commit`). Category A.
3. The coverage predicates read the trailer's argument, so `ticket start F002` covers only F002's folders, not every
   ticket folder: Change 5 says "the ticket's folders". Category A.
4. The new codes, their words and the success lines above are the implementer's (D-104: listed for gate 5.6).
5. `BAD_NOTE` refuses 0 words as well as more than 120, with exit 1 as T-07's note limit; `NOTE_WITHOUT_CLOSE` keeps
   a note from vanishing (T-01) when no close writes it. Category A.
6. `Commits:` keeps the record's order (`git log --oneline`, newest first) and cuts each commit to 7 characters. A
   `Note:` or `Why:` longer than one line goes on as many lines of its label as it needs, split at words (a word longer
   than a line split, never cut); only the heading and a commit whose subject alone passes the width are cut with
   `…`. D-214 (5) names `Commits:`; the rest is category A under T-10.
7. `TICKET_NOT_ACTIVE`'s `next` is null for a done, dropped or missing ticket; its message names `--keep-open`.
8. Spawn prints no warning of the ticket check (only errors refuse), so spawn's output is unchanged; and a copy whose
   commit the repository lacks is not proven published, so it refuses `TICKET_NOT_PUBLISHED` too.
9. The plant fixture's `republish` (`test/plant.ts`) now names the copy by a real commit of the repository: a new
   commit of HEAD's tree whose parent is HEAD (`publishedCommit`), random only where there is no commit. Before, a
   random id named no commit, so Change 8's ancestry test could not pass on any fixture; the owner channel's copy
   always names a commit of the agents' `main`.
10. R-063's test "the criteria a spawn records are the published copy's, not those of the ticket the checkout holds
    since" now edits the checkout without a commit; a committed but unpublished edit refuses by Change 8 (Decision 7),
    which the new `TICKET_NOT_PUBLISHED` test proves.
11. A test of `test/project/coverage-rule.test.ts` that relied on the temporary rule for its board commits ("an
    uncovered commit that a merge's second parent brings …") now covers them by a `ticket done` trailer.
12. The parser drops a removed flag's value from the words its `next` is built from (`OldFlag.value`), so `--lane
    active` gives `limen ticket new '<title>'`, not a title with `active` in it.
13. The hook imports the registry (`src/registry.ts`) to read the parsed call (R-115 OP 1, T-19); the hook's module graph
    grows from 51 to 162 files at its load, and its load time from a median of 152.5 to 333.4 ms (Fix round 1, 7).
14. Fix round 1: `TICKET_MOVED` reads the number's folders at HEAD in all four lanes, so a folder HEAD holds in
    `done/` or `dropped/` and the checkout holds open also refuses, with `next` null; its fix is the move back. The
    code's name and words are the implementer's (D-104, listed for gate 5.6). Category A.
15. Fix round 1: the branch Decision 8 names is read as HEAD of the project's checkout (`place.root`), which is `main`
    there and which `ticket check` compares with; a spawn from a job's worktree or a group member reads the plant's
    root, as its place resolves it. In a workspace with no Git the project's root has no branch, so it reads HEAD of
    the repository the job works in (`place.repository`), as the check read that repository before. Category A.
16. Fix round 1: the race tests of start, drop and commit are in `test/operation.test.ts`, beside those of `ticket done`
    and spawn, since that file tests T-38's shape. Category A (the place of a test, T-29).
17. Fix round 1: `indexFollows` takes a removed entry's id length from the checkout's own index, the entry the line
    removes, rather than from the object format of the repository; a path the index does not hold gets no line.
    Category A.
18. Fix round 2: a start from a folder moved by hand commits its files as the checkout holds them, an edit made with
    the move included, rather than refusing any change beyond the move: `ticket commit` refuses such a folder
    (`TICKET_MOVED`) and names the start, so a start that refused the edit would send it back to `ticket commit`, and the
    two `next`s would name each other. Since this start commits a ticket's content, it first runs the one check of a
    ticket on its text, as `ticket commit` does (T-22: "The check runs in the command that commits a ticket's
    content"), refusing with `TICKET_CHECK_FAILED` and `next` the same start; a start from `planned/` runs no such check,
    since it commits the text HEAD holds. Its warnings are not printed, as at spawn. Category A (D-054 (2) (b)).
19. Fix round 2: "started already" only for a ticket HEAD holds in `active/` (Decisions (10) 1) leaves two other
    folders in `active/` that HEAD does not hold there. One HEAD holds in `done/` or `dropped/` refuses `TICKET_CLOSED`,
    naming HEAD's folder, as the start of a closed ticket does; one HEAD lacks refuses `TICKETS_UNCOMMITTED` with `next`
    `limen ticket commit FNNN`, as the start of a planned folder with uncommitted files does, or `NO_TICKET` when git
    sees none of its files. Change 2 takes "only a ticket in `planned/`", so neither starts. Category A.
20. Fix round 2: the checkout follows a hand-moved start from the tree of the folder as it held it (`indexFollows`, then
    `followCommit` from that tree), not from HEAD, whose two-way read-tree would add the folder's paths over its
    untracked files, which git does not overwrite (guessed from git's rules; not run here). A `CHECKOUT_BEHIND` of that
    start names the read-tree from that tree. Category A.

## Open points

1. The board's generated marker (`src/spec/lanes.ts` `GENERATED`, `templates/spec/build.md`) still names `limen land,
   limen ticket done and limen board --write`, though start and drop regenerate NOW and PROVEN too; R-066 generates
   the whole board.
2. The manual's Board section (R-066's, `removed by R-066 (T-23)`) still says the coordinator keeps TRACK, NEXT, PARKED
   and DROPPED true by hand; a hand commit of the board is no longer published (D-182 (1) gone), and until R-066 the
   board's prose changes only in a job's land, as a keeper's (D-181 (5)).
3. A coordinator's hand commit of a ticket folder made before this lands is now `uncovered` and holds publication
   (the ticket's Risk); the manual and the refusals name `ticket commit`, and R-156's hook on `main` refuses it at the
   commit.
4. Fix round 1, outside its list, left as found: `src/parser.ts:170`'s comment still gives `--lane planned|active` as
   the example of a flag with choices, though `ticket new` no longer has that flag; and some comment lines of files
   this ticket adds or changes stay at 121 to 124 columns (for example `src/spec/ticket-moves.ts:228` and `:371`,
   `src/spec/ticket-outcome.ts:108`, `src/spec/front-matter.ts:13`), as about 190 comment lines of `src/` and `hook/`
   do at `HEAD`; the review named only the two of Fix round 1, 8.
5. Fix round 1: the hook's load time doubled (Fix round 1, 7). Whether that matters is a seat question (a Pi session's
   start), not measured here.
6. Fix round 2, outside its list, left as found: `ticket commit` of a folder in `active/` that HEAD does not hold at all
   (made there by hand, not by `ticket new`) commits it into `active/` with no `started:`, since `TICKET_MOVED` compares
   only with a lane HEAD holds; a start of such a folder refuses (Deviation 19) and names that commit in `next`.
7. Review round 3, note 2: the start after a hand move has no race test of its own (T-38's Check); its validate holds
   the folders' blob ids and `HEAD` in the plan, which `readAgain` compares under the lock, so a change ends
   `STATE_CHANGED`. No ticket rewrites this part; left as found (D-092).
8. A-099 occurred twice in round 2 under load (`review.md` → Round 2): `test/cli/land.test.ts:497` in the gate
   (`WRAPPER_NOT_READY`, SIGKILL) and `:695` in the reviewer's AC-1 run beside it (SIGTERM); both pass alone, and the
   final gate, with nothing beside it, passed. Data for R-161.

## Unmeasured

- The coordinator's use of the commands instead of hand moves and commits, and the share of spawns refused while a
  ticket's commit waits for publication: M-05 (same-task run) and M-06 (lead time) on the seat.
- The context message sizes: M-01 and M-13 at the stage's close (the coordinator's reference +378 bytes here).
