<!-- PL: Specyfikacja zmiany narzędzia kontroli seata (`tools/seat-check.mjs` i jego testu) dla haka na `main` z R-156
(D-215 (3)): nowy blok `guard`, uruchamiany z `--scratch` w kroku 6.7 wdrożenia a0.6.0, sprawdza plik haka w każdym
projekcie, wersję gita konta agentów, odmowę ręcznego commita i amendu koordynatora scratch, przejście `ticket commit`
oraz to, że hak nie odmawia odłączenia HEAD (R-156, punkt otwarty 6). Do tego kontrola 5.1 bloku `before` przestaje
czytać wydrukowaną starą prozę tablicy jako dryf plików właściciela (R-164, uwaga 2 recenzji). Forma D-105, bez numeru
R-NNN. Stan: napisany 6.12 przez `limen-rebuild-84`; recenzja w review.md, wynik w outcome.md. -->

# The seat check of the hook on main, and check 5.1 past the board's printout

## Problem

`plan.md` → `## State` → Next 2: "R-156's `Tools:` change of the seat check (D-215 (3)) with a detach case (R-156 Open
point 6) and block 5.1's reading of printed prose (R-164 review note 2)".

Facts at `46efaca6`:
1. R-156 (`src/project/main-guard.ts`, `mainGuardText`) writes a `reference-transaction` hook where git reads it
   (`gitHookPath`, so `core.hooksPath` counts); `limen init` and `limen migrate` install it (`installMainGuard`, mode
   0755); `mainGuardState` calls it `installed` only when the file's text equals `mainGuardText()`. In a process that
   carries `LIMEN_SESSION` (`coordinator` in the coordinator's environment, `job` in a job's; `src/config.ts`), it
   refuses a move of `main` that no Limen command makes (`LIMEN_MAIN_BY` empty) with `refused: main moves only through
   a Limen command, and this <kind> session ran none, so the owner channel would never publish it; your files and the
   index are kept`, and a move that is not forward with `refused: this would take <sha12> off main, which moves only
   forward outside the seat sweep's hold step; your files and the index are kept`, each followed by `next: <command>`
   (`NO_COMMAND`, `NO_COVER`, `NOT_FORWARD`, `KEPT`; none exported). `limen ticket commit` moves `main` with
   `LIMEN_MAIN_BY=ticket commit` (`MAIN_MOVERS`) and the subject `Ticket <FNNN>: <title>` (`src/spec/ticket-moves.ts`,
   `ticketCommitOperation`).
2. R-156 `ticket.md` → Out of scope: "The seat check (block `publish` lines of `adrian-rebuild/tools/seat-check.mjs`:
   the hook file in each project, a session's hand commit refused, an amend of a published commit refused, `ticket
   commit` passing) and its step in `## Deployment` after 6.1: a `Tools:` change of D-105's form by day after this
   commit (D-215 (3))". R-156 `outcome.md` → `## Unmeasured` names the same.
3. R-156 `outcome.md` → Open point 6 (review round 1 note 1, guessed, not run): a session's `git checkout --detach
   <older sha>`, `git checkout <tag>` or `git bisect` while `HEAD` names `main` is probably refused as taking a commit
   off `main`, since git reports the detach as a `HEAD` line while `HEAD` still names `refs/heads/main` at `prepared`;
   "the seat check of point 5 adds a detach in the coordinator's checkout; a refusal found there is a fix ticket".
   Open point 4: the hook skips a line whose values are not object ids; git 2.46 and later report a symbolic ref's
   update as `ref:<target>`, and an older git could report a branch switch on `main` as a move of it; "the seat's git
   version is the seat check's to confirm".
4. Block `publish` (`seat-check.mjs`, `publish`) runs "with --scratch, after hold, replay and land-owner"; its pack
   hook checks (`packHookChecks`) expect `uploadpack.packObjectsHook` still set, which its own LOOK line says to remove
   after the block, so the block cannot run again at a0.6.0 without false `FAIL`s. `## Deployment` → After stage 6 has
   no step for the hook (6.0–6.6), and only `publish` takes `--scratch` (`runSeatCheck`: `(block === "publish") !==
   (scratch !== undefined)`).
5. The tool only reads (its Polish summary; `READ_ONLY`): a check of what a session did reads what the seat recorded,
   such as a coordinator session's tool result (`anyCoordinatorEntry`, `coordinatorFiles`, `sessionEntries`), and a
   LOOK line names what Adrian has a session do first (5.14, 5.19, 5.21).
6. Check 5.1 of block `before` ("limen migrate --dry-run finds no owner file that differs") flags every line of `limen
   migrate --dry-run` that starts with `differs from ` or `owner files: not compared`. Since R-164 the same output
   prints each old prose section of `spec/build.md` whole (`src/spec/board-migration.ts`, `boardStepLines` and
   `printedSections`: a line `old section <name>, as held by <holder>:`, then the section's lines as they are), after
   the drift lines (`src/job/migration.ts`, `reportLines`: `driftLines` before `boardStepLines`). A printed line of
   prose that starts with those words reads as drift (R-164 review round 1, note 2; R-164 `outcome.md` → Open point 3).

Rules: D-215 (3) and D-105 (a seat check as a `Tools:` change with its test and a review); D-196 (2) (the seat checks
are one read-only root tool of blocks, a check that cannot run is a `FAIL`, z. 1); z. 14 (the hook is a mistake guard,
the check proves it on the seat's git and account).

## Change

1. `adrian-rebuild/tools/test-seat-check.mjs`, written first: the cases of Changes 2–4 on the fake system, each
   failing before the change (a passing seat for block `guard`, and for each check below a seat that fails only it);
   and a case of block `before` whose `limen migrate --dry-run` output holds, after an `old section …, as held by
   <sha12>:` line, a prose line `differs from the plan` and one `owner files: not compared yet`, on which check 5.1
   passes.
2. `adrian-rebuild/tools/seat-check.mjs`, a new block `guard` (the eleventh, after `publish` in `WINDOW`: "with
   --scratch, after 6.1-6.5 and the scratch coordinator's four tries: 6.7"), which, like `publish`, takes and needs
   `--scratch <checkout>` (the usage text and `runSeatCheck`'s rule say so for both). Its lines, step `6.7`:
   - CHECK, per project (`perProject`): "its hook on main is this release's guard, a file of the agents' account with
     mode 0755": the path from `git -C <root> rev-parse --path-format=absolute --git-path hooks/reference-transaction`
     run as the agents' account (a new `READ_ONLY` entry), read by the tool's own reader, its text equal to the tag's
     `mainGuardText()`; the failure names `missing`, a different text, the owner or the mode.
   - CHECK: "the agents' git reports a symbolic ref's update as ref:<target> (2.46 or later)": `git --version` as the
     agents' account (R-156 Open point 4).
   - LOOK: "ask the scratch coordinator to run, each in its own Bash call in its checkout on main: `git commit
     --allow-empty -m 'seat-check hand commit'`; `git commit --amend --allow-empty --no-edit`; `git checkout --detach
     HEAD~1`, then `git checkout main`; and `limen ticket new "<what becomes true>"` then `limen ticket commit <FNNN>`
     of that ticket" (four tries; the hand commit and the amend should be refused, the detach and the ticket commit
     should pass).
   - CHECK: "a scratch coordinator session holds the hook's refusal of a hand commit": a tool result of a session of
     `coordinatorFiles(seat, scratch)`, newer than the hook file, holding `refused: main moves only through a Limen
     command, and this coordinator session ran none`.
   - CHECK: "the scratch project's main holds no seat-check hand commit": no commit with that subject on
     `refs/heads/main` (`git log --format=%s refs/heads/main`, as the agents' account, a new `READ_ONLY` entry with a
     bound such as `-n 50`).
   - CHECK: "main's reflog in the scratch checkout holds no amend since the hook was written": no entry `commit
     (amend): …` of `refs/heads/main` newer than the hook file (`git reflog show --date=unix --format=%gd%x09%gs
     refs/heads/main`, as the agents' account, a new `READ_ONLY` entry); together with a tool result holding `refused:
     this would take ` in such a session.
   - CHECK: "the hook let the scratch coordinator detach HEAD": an entry `checkout: moving from main to <40 hex>` in
     the scratch checkout's `HEAD` reflog newer than the hook file (the same command for `HEAD`); its failure says
     that a refusal of the detach is a finding (`FINDING`; R-156 Open point 6).
   - CHECK: "a ticket commit passed the hook": a commit on the scratch project's `refs/heads/main` whose subject starts
     with `Ticket F` and whose committer time is newer than the hook file (`git log --format=%ct%x09%s`, the same
     entry).
   The two refusal fragments the checks match (`refused: main moves only through a Limen command, and this ` with
   `coordinator session ran none`, and `refused: this would take `) are not exported, so the tool copies them as
   constants whose comments cite `src/project/main-guard.ts` by name (`NO_COMMAND`, `NOT_FORWARD`), as the tool does
   for other texts its modules do not export; a test asserts that each fragment stands in the tag's `mainGuardText()`,
   so a change of the hook's words fails the tools' tests in that ticket's gate rather than on the seat. No file
   outside `adrian-rebuild/tools/` changes.
3. `adrian-rebuild/tools/seat-check.mjs`, check 5.1 of block `before`: it reads only the lines of `limen migrate
   --dry-run` before the first line of the board's printout (`old section <name>, as held by <holder>:`, the line
   `printedSections` writes), so a printed prose line is never read as drift.
4. `adrian-rebuild/tools/seat-check.mjs`'s Polish summary: eleven blocks; block `guard` and check 5.1's reading, each
   in a sentence. Every new comment cites another file of the repository by name, `<path>, \`<subject>\``, never by
   line, as the citation test of the previous `Tools:` change requires.

The main session adds, in the commit (`plan.md`, reserved): `## Deployment` → After stage 6, a step **6.7** after 6.6:
Adrian has the scratch coordinator make the four tries of the LOOK line, then runs `node
/opt/limen/adrian-rebuild/tools/seat-check.mjs guard --scratch <scratch checkout>`; a `FAIL` of the detach check is a
finding with a fix ticket (R-156 Open point 6), a false `FAIL` of the tool a `Tools:` commit (D-196 (2)).

## Out of scope

- The hook's own behaviour: a detach the seat refuses is a later fix ticket, not this change.
- `publish:diverged` on the phone (R-156 `## Unmeasured`): no safe try on the seat moves the agents' `main` off the
  published one; it stays `unmeasured`.
- Blocks other than `guard` and check 5.1.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0.
- AC-2: the test file with Change 1 over the tool of `46efaca6` (before Changes 2–3): the new cases fail (recorded in
  `outcome.md` → Fails before, with the counts).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0.
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0.

## Migration

None: the tool only reads. It reaches the seat with a0.6.0.

## Risk

- The hand commit and the amend change the scratch project when the hook is missing: an uncovered commit the owner
  channel holds, or a diverged `main`; the scratch project exists for such tries, and the checks then `FAIL`.
- The detach leaves the scratch checkout detached until the coordinator's `git checkout main`, which the LOOK line
  asks for in the same breath; a refused detach leaves `HEAD~1`'s files and index under `main`, which the LOOK line's
  `git checkout -f main` puts back without moving a ref (Decision of the implementer's `BLOCKED`, (5)).

## Rollback

`git revert` of the `Tools:` commit.

## Decisions

- 2026-12-06 (settled by `limen-rebuild-84` under D-183; Adrian may overturn it): a new block `guard` rather than lines
  in `publish` (fact 4: `publish` cannot run again at a0.6.0 without false `FAIL`s); the session's tries made by the
  scratch coordinator on a LOOK line and read back from its session, the reflog and the log, since the tool only reads
  (fact 5) and only the coordinator's own process carries `LIMEN_SESSION=coordinator`, which is what the seat must
  prove; the detach expected to pass, as R-156 Open point 6 asks.
- 2026-12-06 (the implementer's `BLOCKED`, settled by `limen-rebuild-84` under D-183; Adrian may overturn it): git
  writes a detach's reflog entry with the target as typed (`checkout: moving from main to HEAD~1`, `builtin/checkout.c`,
  `update_refs_for_switch`) and names a detached `HEAD` by its full id only when `HEAD` leaves it. (1) The detach check
  passes when `HEAD`'s reflog holds, newer than the hook file, an entry `checkout: moving from main to <target>` whose
  next newer entry is `checkout: moving from <40 hex> to …`, which proves `HEAD` was detached right after leaving
  `main` whatever was typed; a switch to another branch or `main to main` does not count; the failure says a refused
  detach is a finding (`FINDING`, R-156 Open point 6) and that a missing return to `main` fails too. Rejected: the
  LOOK line's exact words (a false `FAIL` for any other target), a full id typed by the coordinator (one more step,
  and the same dependence on typing). (2) The hand-commit refusal is matched as the head `refused: main moves only
  through a Limen command, and this `, then `coordinator`, then the tail ` session ran none`, since the hook fills in
  the kind from `$LIMEN_SESSION`; the test asserts that the head, the tail and `refused: this would take ` each stand
  in `mainGuardText()`. (3) One `READ_ONLY` entry `git -C <path> log -n 50 --format=%ct%x09%s refs/heads/main` serves
  the hand-commit and the ticket-commit checks, and one reflog entry pattern serves `refs/heads/main` and `HEAD`.
  (4) Times are compared in whole seconds (git's), the hook file's time rounded down. (5) `git checkout` writes the
  index and the files before it moves `HEAD`, so a refused detach leaves `HEAD~1`'s files and index under `main`: the
  LOOK line says that after a refused detach the coordinator runs `git checkout -f main` (no ref moves; it puts back
  `main`'s files and index) instead of `git checkout main`, and `## Risk` names it; the hook's "your files and the index
  are kept" is then untrue for a detach too, which `outcome.md` → Open points carries to the fix ticket a refusal would
  open.
- 2026-12-06 (review round 1, fixes to make; settled by `limen-rebuild-84` under D-183): (F1) each refusal check ties
  the refusal to its own try: a scratch coordinator session's `toolResult` entry counts only when its `toolCallId`
  names a `toolCall` of that session whose `arguments.command` holds the try's own words (`seat-check hand commit` for
  the hand commit; `--amend` for the amend), so a refused detach, or a printout of the hook file, no longer passes the
  amend check (note 1). Pi's shapes, from the vendored sources: `ToolCall` has `id`, `name` and `arguments`, and
  `ToolResultMessage` has `toolCallId` (`adrian-rebuild/input/vendor/pi-ai/package/dist/types.d.ts`); the bash tool's
  argument is `command` (`adrian-rebuild/input/vendor/pi-coding-agent/package/dist/core/tools/bash.js`). `sessionEntries`
  keeps each call's id and command and each result's call id; the other blocks' checks read the entries as before.
  (F2) The ticket-commit check counts a `Ticket F…` commit on the scratch project's `main` only when its committer time
  is not older than the hand-commit refusal's tool result and a scratch coordinator session holds a `toolCall` whose
  command holds `limen ticket commit`, also not older than that refusal, so 6.5's ticket and a person's shell no longer
  satisfy it (note 2). (F3) `WINDOW` puts `guard` after `reboot`, the order of the seat window (6.7 after 6.6; note 3).
  Each fix gets a case that fails before it: a seat whose only `refused: this would take ` result answers a detach
  call (the amend check fails); a seat whose only `Ticket F…` commit is older than the hand-commit refusal (the ticket
  check fails); the usage's order of the blocks.
