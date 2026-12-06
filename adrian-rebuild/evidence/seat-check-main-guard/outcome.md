<!-- PL: Wynik zmiany narzędzia kontroli seata dla haka na `main` z R-156 (D-215 (3)): nowy blok `guard` (krok 6.7,
ostatni w kolejności okna, jak `publish` tylko z `--scratch`) sprawdza w każdym projekcie plik haka i wersję gita konta
agentów, a cztery próby koordynatora scratch odczytuje z jego sesji, logu `main` i reflogów checkoutu. Kontrola 5.1
bloku `before` nie bierze już wydrukowanej prozy starej tablicy za dryf plików właściciela. Zawiera przebieg testów
sprzed zmiany narzędzia (23 nowe testy padają), rundę poprawek 1 (odmowa liczy się tylko jako wynik wywołania własnej
próby, commit ticketu od odmowy ręcznego commita z wywołaniem `limen ticket commit`, `guard` po `reboot`; 7 testów pada
przed nią), odstępstwa i punkty otwarte. Stan: zamknięte 6.12 przez `limen-rebuild-84`; bramka sesji głównej zielona,
recenzja PASS w rundzie 2 (review.md). -->

# Outcome: the seat check of the hook on main, and check 5.1 past the board's printout

## Done

1. `adrian-rebuild/tools/test-seat-check.mjs`, written first. `passingSeat("guard")` holds the scratch project too
   (`SCRATCH_BLOCKS`, as for `publish`), and `guardStory` adds:
   - in each project, the hook at `<root>/.git/hooks/reference-transaction` that `git rev-parse --path-format=absolute
     --git-path hooks/reference-transaction` names, with the text of `mainGuardText()`, owned by the agents' account,
     mode 0755, written at T0 + 1 h;
   - `git version 2.46.0`;
   - a third session of the scratch coordinator, holding after the hook was written each try as a Bash call with its
     id and command, then the tool result that answers it (`TRIES`, Fix round 1): the hand commit and the amend refused
     with the hook's words, the detach, the return to main, `limen ticket new` and `limen ticket commit F007`;
   - main's log with a ticket commit after the hook;
   - main's reflog with only an amend from before the hook;
   - HEAD's reflog with `checkout: moving from main to HEAD~1`, then `checkout: moving from <40 hex> to main`.

   `MAIN_GUARD_CASES` (20 cases, numbers 218–237 of the case loop) each break one thing, and only that check fails,
   except where the ticket check has no hand-commit refusal to count from (Fix round 1, F2):
   - the hook: missing, another text, root's, mode 0644;
   - git 2.45.2, and 2.5.0, which is older by its numbers though "5" sorts after "46" as text;
   - the hand-commit refusal: gone, older than the hook, or the answer to another commit's call (each also fails the
     ticket check);
   - a `seat-check hand commit` on main;
   - an amend in main's reflog after the hook, the amend's refusal gone from the session, or the only `refused: this
     would take ` the answer to the detach's call;
   - the detach: refused (`main to main` after `git checkout -f main`), before the hook, with no return, or a switch to
     a branch and back;
   - a ticket commit only from before the hook, only from before the hand-commit refusal, or with no `limen ticket
     commit` call in the session.

   Separate tests check:
   - the usage error of `guard` without `--scratch`, and the usage line naming both blocks;
   - eleven blocks, and the usage's order of them, `guard` after `reboot` (Fix round 1, F3);
   - the LOOK line's tries, `git checkout -f main` included;
   - that a refused detach's FAIL line calls it a finding;
   - that the three copied words of the hook stand in `mainGuardText()`;
   - check 5.1 on a `limen migrate --dry-run` output whose `old section NOTES, as held by dddddddddddd:` is followed by
     `differs from the plan` and `owner files: not compared yet` (it passes), and on one with a real drift line before
     that printout (it fails, naming only that line).
2. `adrian-rebuild/tools/seat-check.mjs`, block `guard`, the eleventh. It is the last in `WINDOW`, after `reboot` (Fix
   round 1, F3), with "with --scratch, after 6.1-6.5 and the scratch coordinator's four tries: 6.7". `SCRATCH_BLOCKS`
   (`publish`, `guard`) drives both the usage line ("--scratch only and always with publish and guard") and
   `runSeatCheck`'s rule (`<block> needs --scratch <checkout>`). Its lines, all step 6.7:
   - CHECK per project, "its hook on main is this release's guard, a file of the agents' account with mode 0755". It
     reads the path from `git rev-parse` as the agents' account, then reads the file with `text()`. The failure names
     `missing`, the file's kind, uid and mode, or "its text is not this release's guard".
   - CHECK "the agents' git reports a symbolic ref's update as ref:<target> (2.46 or later)" (`git --version`).
   - LOOK with the four tries. After a refused detach it asks for `git checkout -f main` instead of `git checkout main`
     (Decision (5)).
   - CHECK "a scratch coordinator session holds the hook's refusal of a hand commit". This is a tool result since the
     hook was written that holds `NO_COMMAND_HEAD` + `coordinator` (from `COORDINATOR_SETS.LIMEN_SESSION`) +
     `NO_COMMAND_TAIL` (Decision (2)), and that answers a Bash call of its session whose command holds `seat-check hand
     commit` (Fix round 1, F1).
   - CHECK "the scratch project's main holds no seat-check hand commit".
   - CHECK "main's reflog in the scratch checkout holds no amend since the hook was written". It also needs a tool
     result holding `refused: this would take ` that answers a Bash call whose command holds `--amend` (F1).
   - CHECK "the hook let the scratch coordinator detach HEAD". This uses Decision (1)'s rule: an entry `checkout:
     moving from main to <target>` since the hook, whose next newer entry is `checkout: moving from <40 hex> to …`. Its
     failure lists the moves off main it saw, calls a refused detach `FINDING` (R-156 Open point 6), and says a missing
     return fails too.
   - CHECK "a ticket commit passed the hook": a subject that starts with `Ticket F`, with a committer time not older
     than the first hand-commit refusal of the check above, and a Bash call of a scratch coordinator session whose
     command holds `limen ticket commit`, also not older (F2).

   Times are whole seconds, with the hook's time rounded down (Decision (4)). Four new `READ_ONLY` entries, all run as
   the agents' account (Decision (3)):
   - the `rev-parse --git-path`;
   - `git --version`;
   - `git -C <path> log -n 50 --format=%ct%x09%s refs/heads/main`;
   - `git -C <path> reflog show --date=unix --format=%gd%x09%gs <refs/heads/main|HEAD>`.

   The copied words (`NO_COMMAND_HEAD`, `NO_COMMAND_TAIL`, `NOT_FORWARD_HEAD`) are exported for the test. Their comment
   cites `src/project/main-guard.ts, \`NO_COMMAND\`, \`NOT_FORWARD\``. `src/project/main-guard.ts` is unchanged.
3. Check 5.1 of block `before` reads only the lines before the first line that matches `BOARD_PRINTOUT`, `old section
   <name>, as held by <holder>:` (`src/spec/board-migration.ts, \`printedSections\``). The holder may be a sha12 or
   `spec/build.md in place`.
4. Polish summaries. `seat-check.mjs`: stages 5 and 6, eleven blocks, one sentence on block `guard`, one on check 5.1.
   `test-seat-check.mjs`: eleven blocks, and the guard seat, its cases and the new tests.

## Fails before

This is my own run: `fails-before.mjs` takes only files under `test/`. It ran the test file with Change 1 over the tool
of `46efaca6`. At that point the working tree's `seat-check.mjs` was unchanged; it is the same at `46efaca6` and at
`HEAD` `1bceeba4`. Command: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 1, tests 322, pass 299,
fail 23. The 23 failing tests are all new or changed ones:

```
✖ a missing block is a usage error that names the eleven blocks          10 !== 11
✖ guard without --scratch is a usage error that says it needs one, as publish does
    The input did not match /^seat-check: guard needs --scratch <checkout>\n/.
    Input: 'seat-check: unknown block or extra words: guard\n' + 'usage: … --scratch only and always with publish\n' …
✖ guard: 6.7 alpha: its hook on main is this release's guard, … (case 218) … (case 233)    16 tests, each 2 !== 1
✖ 6.7: the LOOK line asks the scratch coordinator for the four tries, …   no LOOK 6.7 line
✖ 6.7: a refused detach is a FAIL that calls it a finding                 (no FAIL line: undefined)
✖ the hook's words that block guard matches stand in this release's mainGuardText()
    seat-check.mjs exports no NO_COMMAND_HEAD
✖ 5.1: prose of the board's printout after its first old-section line is never read as a differing owner file
    + 'FAIL 5.1 alpha: limen migrate --dry-run finds no owner file that differs: differs from the plan; owner files:
       not compared yet'
✖ 5.1: a differing owner file before the board's printout still fails the check
    + '… differs: differs from HEAD: CLAUDE.md; differs from the plan; owner files: not compared yet'
    - '… differs: differs from HEAD: CLAUDE.md'
```

`2 !== 1` is the case loop's exit-code assertion: the old tool answers `guard` with the usage error, exit 2. The test
"guard: every check passes …" did not exist yet, because the loop over `BLOCKS` had no `guard`. It is the 323rd test
after the change.

## Fix round 1

The fixes of `ticket.md` → `## Decisions` → "review round 1, fixes to make", by a second implementer on 2026-12-06.

1. F1, each refusal tied to its own try. `sessionEntries` keeps its fields and adds two: `commands`, each tool call's
   `id` and Bash `command` (the empty string for another tool), and `callId`, the `toolCallId` of a tool result.
   `refusalTimes(seat, project, words, asked)` takes a tool result since the hook only when it holds the hook's words
   and its `callId` names a call of the same session whose command holds `asked`: `seat-check hand commit`
   (`HAND_COMMIT`) for the hand commit, `--amend` (`AMEND_TRY`) for the amend. `refusalProblem` replaces
   `scratchRefusal`, and its failure names both. The LOOK line takes these words, and `limen ticket commit`
   (`TICKET_COMMIT_TRY`), from the same constants, so the LOOK line asks for the words that the checks match. Its text
   is unchanged.
2. F2, the ticket check counted from the hand-commit refusal (`ticketProblem`). It counts from the first hand-commit
   refusal of F1, rounded down to whole seconds as the hook's time is (Decision (4)). It counts a `Ticket F…` commit
   on main whose committer time is not older than that refusal, and it also needs a Bash call of a scratch coordinator
   session, not older than that refusal, whose command holds `limen ticket commit`. With no such refusal, the check
   fails and says that it has no time to count from. Then the hand-commit check fails too, so these two checks fail
   together (cases 224–226).
3. F3: `WINDOW` and `CHECKS` put `guard` after `reboot`, so the usage lists it last.

Cases written first, each failing before its fix:
- the usage's order of the blocks (F3);
- case 226, a hand-commit refusal that answers `git commit -m 'fix the notes'` (F1);
- case 230, the only `refused: this would take ` answers the detach's call, and the amend's call and result are gone
  (F1, the case the decision names);
- case 236, the only `Ticket F…` commit is after the hook and before the hand-commit refusal (F2, the case the
  decision names);
- case 237, no `limen ticket commit` call in the session (F2).

The passing seat's session now holds the calls with ids and their results (`TRIES`, `triesSession`, `triesSay`).
`AMEND_REFUSED` is renamed `NOT_FORWARD_REFUSED`, because a refused detach gives the same words. Cases 224 and 225
(the hand-commit refusal gone, or older than the hook) now also expect the ticket check's FAIL line (F2).

Before the fix: the test file with these changes, over the tool as round 1's diff left it. Command: `node --test
adrian-rebuild/tools/test-seat-check.mjs` → exit 1, tests 328, pass 321, fail 7:

```
✖ the usage lists the blocks in the order of the seat window, guard's 6.7 after reboot's 5.11 and 6.6
    actual [..., 'publish', 'guard', 'reboot'], expected [..., 'publish', 'reboot', 'guard']
✖ guard: 6.7 a scratch coordinator session holds the hook's refusal of a hand commit … (case 224)    1 !== 2
✖ guard: 6.7 a scratch coordinator session holds the hook's refusal of a hand commit … (case 225)    1 !== 2
✖ guard: 6.7 a scratch coordinator session holds the hook's refusal of a hand commit … (case 226)    0 !== 1
✖ guard: 6.7 main's reflog in the scratch checkout holds no amend since the hook was written … (case 230)   0 !== 1
✖ guard: 6.7 a ticket commit passed the hook … (case 236)    0 !== 1
✖ guard: 6.7 a ticket commit passed the hook … (case 237)    0 !== 1
```

`0 !== 1` is the exit-code assertion: the old tool passes every check on that seat. `1 !== 2` is the count of FAIL
lines: the old ticket check passes with no hand-commit refusal. The run was repeated with the final test file (after
one Biome format change of `TRIES`). The test file ran over a copy of the tool in the scratchpad, rebuilt as `git
show HEAD:adrian-rebuild/tools/seat-check.mjs` with the tool's part of
`node_modules/.rebuild-review/seat-check-main-guard.diff` applied. The copy had absolute imports, and the citation
test was skipped (`--test-skip-pattern`), because it reads the files beside the test. Result: exit 1, tests 327,
pass 320, and the same 7 fail.

After the fix: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 328, pass 328, fail 0. The new
cases' FAIL lines, printed from a scratchpad copy of the test file:
- case 230: `FAIL 6.7 main's reflog in the scratch checkout holds no amend since the hook was written: no tool result
  since 2026-12-03T09:00:00.000Z in the 3 session files of scratch's coordinator holds "refused: this would take " and
  answers a call that holds "--amend"`;
- case 236: `FAIL 6.7 a ticket commit passed the hook: no commit of main since the refusal of the seat-check hand
  commit at 2026-12-03T10:00:00.000Z has a subject that starts with "Ticket F"`;
- case 237: `FAIL 6.7 a ticket commit passed the hook: no Bash call of scratch's coordinator since the refusal of the
  seat-check hand commit at 2026-12-03T10:00:00.000Z holds "limen ticket commit"`;
- cases 224–226, the second line: `FAIL 6.7 a ticket commit passed the hook: no refusal of the seat-check hand commit
  to count from, so no ticket commit can be told from one before the tries`.

The passing seat still gives `seat-check guard at 1111…: 9 pass, 0 fail, 1 look`, with the same LOOK line.

Choices the decision left open:
- F2 counts from the first hand-commit refusal since the hook, not the newest one. A coordinator that tries the hand
  commit again after its ticket commit keeps a passing check. 6.5's ticket still does not count, because no refusal
  of a call with `seat-check hand commit` comes before it.
- The call's tool name is not checked, only its `arguments.command`, as F1 names it. The command alone ties the call
  to its try. The tool name a coordinator's Bash call has under the bridge was not looked at here.
- Change 1 asked for a seat that fails only the hand-commit check. Since F2, no such seat exists: the ticket check
  counts from that refusal, so a seat without it fails both checks, and the cases expect both FAIL lines.

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-seat-check.mjs` → exit 0, tests 328, pass 328, fail 0 (after Fix round
  1; 323/323 before it).
- AC-2: the run of `## Fails before`, and for the fixes the run of `## Fix round 1`.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild/tools/seat-check.mjs adrian-rebuild/tools/test-seat-check.mjs`
  → exit 0 ("Checked 2 files"), after Fix round 1.
- AC-4: `node adrian-rebuild/tools/check.mjs` → exit 0, 0 errors, after Fix round 1.
- After Fix round 1: `npx tsc --noEmit` → exit 0. `npx biome check --error-on-warnings adrian-rebuild` → exit 0
  ("Checked 44 files").
- The FAIL lines as Adrian would read them. A copy of the test file in the scratchpad, with absolute imports and one
  printing test, printed every case's line. Two examples:
  - `FAIL 6.7 the hook let the scratch coordinator detach HEAD: no move off main since 2026-12-03T09:00:00.000Z left
    HEAD detached (moves off main: checkout: moving from main to main): a refused detach is a finding for audit.md,
    whose fix ticket the session opens (R-156 Open point 6), and a detach with no return to main fails too`
  - `FAIL 6.7 alpha: its hook on main is …: /srv/alpha/.git/hooks/reference-transaction: it is a file of uid 0 with mode
    0755`

  On the passing seat: `seat-check guard at 1111…: 9 pass, 0 fail, 1 look`.
- Output formats checked read-only on this repository's own reflog and log. `git reflog show --date=unix
  --format=%gd%x09%gs` prints `HEAD@{1796554087}<TAB>commit: …` and `adrian-rebuild@{…}<TAB>…`. `git log
  --format=%ct%x09%s` prints `<seconds><TAB><subject>`.
- The main session's gate: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/seat-check-main-guard.gate` → exit
  0 (3130/3130, tools 768/768) before Fix round 1; `… --out node_modules/.rebuild-review/seat-check-main-guard.gate2` → exit
  0 (3130/3130, tools 773/773) after it.
- Unmeasured: the block on the seat, against the real git, the real hook and real Pi sessions. No `## Measurement` M-NN
  fits. The measurement is the step 6.7 the main session adds to `## Deployment` (the ticket's last paragraph of
  `## Change`). There, a `FAIL` of the detach check is a finding, and a false `FAIL` of the tool is a `Tools:` commit
  (D-196 (2)). Since Fix round 1, the refusal checks and the ticket check also depend on the shapes that the vendored
  Pi types give: the coordinator's session must record each Bash call with its `id` and `arguments.command`, and each
  result with its `toolCallId`. Step 6.7 is the first time this is read from a real session.

## Deviations

1. `publish`'s lookup of the scratch project moved into a shared `scratchProject(seat)`, memoised under the same key,
   with the same error. `publish` now calls it, so block `publish` changed in code though `## Out of scope` leaves it
   alone. Its behaviour is unchanged and its tests pass as they were. The alternative was a second copy of the same
   eight lines in `guard`.
2. Beyond Change 1's one case for check 5.1, a companion test: a drift line before the printout still fails, naming
   only that line. It guards against cutting too much. It failed before too, because the old check also named the
   printout's two prose lines.
3. The test of the copied words reads the module through `await import("./seat-check.mjs")`, not the static import.
   Over the old tool, a static import of a missing export fails the file's load, and with it every test, so the
   fails-before run would have shown no counts. The test's comment says why.

## Open points

1. For the fix ticket a refused detach would open (Decision (5)). `git checkout` writes the index and the files before
   it moves HEAD. A detach the hook refuses therefore leaves HEAD~1's files and index under `main`, and the hook's
   closing words "your files and the index are kept" are then untrue. The LOOK line's `git checkout -f main` puts
   `main`'s files back on the scratch checkout. `src/project/main-guard.ts` is unchanged here.
2. The message form of a `git checkout` reflog entry was not run here. In a throwaway repository the permission system
   denied `git checkout`, and my rules forbid it. Decision (1) rests on git's `builtin/checkout.c`. Step 6.7 is the
   first run against git. If both entries are missing after a detach that visibly passed, that is a false `FAIL`, and
   the fix is a `Tools:` commit.
3. The checks read git's default reflog messages. If `GIT_REFLOG_ACTION` were set in the coordinator's environment, git
   would write its value in place of `checkout: moving from …` and `commit (amend)`, and those two checks would
   `FAIL` falsely. Nothing in Limen sets it, as far as I found. The reflog also needs `core.logAllRefUpdates`, which is
   on by default in a checkout with a working tree. `FROM_DETACHED` reads a 40-hex id, the ticket's form, so a SHA-256
   repository would need 64.
4. `guard` stands right after `publish` in `WINDOW`, as I read "the eleventh, after `publish`", so it comes before
   `reboot` in the usage list. In time, its step 6.7 comes after `reboot`'s 5.11. If the main session meant the last
   place, moving it is a one-line change, and the tests do not depend on the order. Settled by Fix round 1, F3:
   `guard` is now the last block, and a test asserts the order.
5. The hand-commit check reads main's last 50 commits (`RECENT_COMMITS`). A hand commit with more than 50 commits above
   it would go unread. The scratch project takes few commits between 6.1 and 6.7.
6. Review round 2's note 4: the ticket check counts from the hand-commit refusal, so a coordinator that makes the
   ticket commit first, or in the same message as the hand commit, gets a false `FAIL`. The main session's step 6.7 in
   `plan.md` → `## Deployment` asks for the four tries in the LOOK line's order, one Bash call per message; the `FAIL`
   names what is missing, and the ticket try made again recovers it.
7. Review round 2's note 5 (guessed): the hook check wants mode 0755 exactly, and `installMainGuard` writes it with
   0755 before the umask; an agents' umask of 027 or 077 would give a working guard of 0750 or 0700 and a false `FAIL`.
   The seat's 6.7 shows it; such a `FAIL` is a `Tools:` commit (or R-156's install sets the mode).
