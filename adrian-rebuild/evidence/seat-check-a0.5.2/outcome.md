<!-- PL: Wynik poprawki narzędzia kontroli seata (`tools/seat-check.mjs`) po bloku `coordinator` przy a0.5.2
(D-207 (3)): obie kontrole 5.19 rozpoznają odmowę strażnika dla każdego wywołania `crontab` ze słowem `-e` (także
`timeout 20 crontab -e </dev/null`, także z korektą steeru po niej), a kontrole sesji koordynatora (0.5, 5.4, 5.10,
5.11) czytają tylko pliki sesji od startu z rejestracji i bez takiego pliku każą wysłać koordynatorowi jedną wiadomość.
Nowe testy (9) padały na narzędziu z `0bcc984` (5 z 9, każdy z oczekiwanego powodu), po zmianie przechodzą wszystkie
301. Stan: zamknięty: recenzja PASS w rundzie 1 (review.md), kryteria uruchomione przez sesję główną. -->

# Outcome: the seat check matches a refusal of any `crontab -e` call and reads coordinator sessions since the start

## Done

1. `adrian-rebuild/tools/seat-check.mjs`, Change 1: one matcher, `refusesCrontabEdit`, for both 5.19 checks (the
   coordinator's and the job's). A tool result passes when its text starts with the guard's words before the call
   (`Refused` and a backtick), the call runs to the next backtick (no simple command holds one,
   `src/job/session-commands.ts`), the guard's fixed words follow it, and the call's program, by any path and without
   its quotes, is `crontab` with the word `-e`. The words around the call are not copied: `REFUSAL_HEAD` and
   `REFUSAL_TAIL` are `timerRefusal("crontab -e")` split at the call, so a change of the guard's text moves the
   matcher with it. What follows the fixed words, such as the correction R-149's steering hook adds to the end of a
   tool result, does not count. The bare form still matches (the passing seat's fixture keeps it).
2. `adrian-rebuild/tools/seat-check.mjs`, Change 2: `sinceStart` gives a coordinator's session files whose first
   entry (Pi's session header, `pi-coding-agent/package/dist/core/session-manager.js`, `newSession`, lines 692-706) is
   at or after the registration's `startedAt`, still ordered by their time of change; `newestCoordinatorFile` takes
   the last of them. With none it throws "no session of <project>'s coordinator since its start at <startedAt>: send
   it one message, since Pi writes a session file only once it holds a conversation". Its readers: 0.5 (the bridge
   contract), 5.4 (the answer and the `CLAUDE.md` line) and block `reboot`'s 5.11 (context message, then the owed wake).
   5.10's `coordinatorStart` reads its context messages in the same files, so a coordinator with no file since its
   start fails 5.10 with the same remedy; a file since the start with no context message keeps 5.10's own message.
   A file whose first entry names no time does not count.
3. `registeredStart`: one reading of a registration's start (missing file, a start that is no time), now used by
   `sinceStart` and by R-151's `newestStart` (5.3's memory check), whose messages stay the same; before, 5.10 read
   `Date.parse(record.startedAt)` with no check, so a start that was no time gave its "no context message" line.
4. `adrian-rebuild/tools/test-seat-check.mjs`: 9 new tests after R-149's 5.14 tests:
   - 5.19, the seat's form `timeout 20 crontab -e </dev/null` passes the job check, the coordinator check, and the job
     check with a correction after the refusal in a second text part of the same tool result (R-149's delivery);
   - 5.19, a table of 4 tool results that each name `crontab -e` and are no refusal of it, each failing the job check
     alone: the call in other words, the refusal of `crontab -l`, the refusal's words after other text, and the quoted
     call with other words after it;
   - 0.5, 5.4, 5.10: alpha's coordinator registered at `T0 + 2 h`, an hour after the newest entry of its two files,
     gives exactly four `FAIL` lines, each with the remedy: 0.5's contract, 5.4's answer, 5.4's `CLAUDE.md`, 5.10's start
     times;
   - 0.5, 5.4: the same seat with a third file whose first entry is the start and which holds an answer passes the
     block, while the older newest file's contract is made to fail, so the pass shows the checks read the new file.
5. Both files' Polish summaries name the change.

## Proof

| Command | Exit | Result |
|---|---|---|
| `node --test adrian-rebuild/tools/test-seat-check.mjs` (AC-1) | 0 | tests 301, pass 301, fail 0 |
| `npx biome check --error-on-warnings adrian-rebuild` (AC-2; covers `adrian-rebuild/tools`) | 0 | "Checked 38 files … No fixes applied." |
| `node adrian-rebuild/tools/check.mjs` (AC-2) | 0 | "… PL summaries: 559 files; ticket folders: 119; changes: 119 entries; 0 errors" |
| `npx tsc --noEmit` | 0 | no output |

The main session ran AC-1 and AC-2 again on the final tree (exit 0, 301/301; 0 errors), and the final test file
against the tool at `0bcc984` in its scratchpad: 301 tests, 296 pass, 5 fail, the five of `## Fails before` item 2. The
gate runs at a0.5.3's PATCH close.

## Fails before

1. Before the tool changed, with only the new tests in the working tree and `seat-check.mjs` at `0bcc984`:
   `node --test --test-name-pattern='^(5\.19: the refusal of|5\.19: a tool result with|0\.5, 5\.4)'
   adrian-rebuild/tools/test-seat-check.mjs` → exit 1, tests 9, pass 4, fail 5. One of the four passing tests was
   renamed afterwards ("…passes, not the older newest one" → "…passes, and the checks read that file").
2. The final test file against the tool of `0bcc984` (a scratch copy of the tree with `git show
   0bcc984:adrian-rebuild/tools/seat-check.mjs` beside it, `src/`, `seat/` and the rest linked to the checkout) → exit 1,
   tests 301, pass 296, fail 5; every test of `0bcc984` passes, and the 5 that fail are new, each for the expected
   reason:
   - "5.19: the refusal of a crontab -e call with a timeout and a redirection passes the job check": `actual: [ [ 'FAIL
     5.19 a job session holds the refusal of crontab -e: no job session holds it' ], false ]` (the false `FAIL` of
     a0.5.2);
   - "… passes the coordinator check": `[ [ 'FAIL 5.19 a coordinator session holds the refusal of crontab -e: none of 4
     session files holds it' ], false ]`;
   - "5.19: the refusal of crontab -e with a correction after it in the same tool result passes the job check": the
     job check's `FAIL`, as above;
   - "5.19: a tool result with the refusal's words after other text does not pass the job check": `actual: []`, a
     false `PASS` of `includes`;
   - "0.5, 5.4, 5.10: a coordinator with no session file since its start fails each check of its session with the
     remedy": `actual: [ "FAIL 5.10 the start times of the coordinators and of the newest job: no session of alpha's
     coordinator holds a context message after its start" ]`, so 0.5 and 5.4 passed on the file from before the start
     (the false `PASS` of a0.5.2) and 5.10 named no remedy.

## Deviations from the ticket

1. Fact 2 places the fourth reader of `newestCoordinatorFile` in block `publish` (`:2864` at `7b7496a`); that line is
   block `reboot`'s 5.11 ("its newest coordinator session holds the context message, then the owed wake"). It reads
   the session since the start now, as Change 2 says of every check that reads the coordinator's newest session. After
   the reboot the start tool registers again and the owed wake starts a turn, so the new session has a file; the
   passing `reboot` seat of the tests still passes.
2. `newestStart` (R-151, 5.3) now reads the start through `registeredStart` (Done 3), with no change of behaviour (its
   five tests pass), so the tool parses a registration's start in one place.

## Open points

1. AC-3, how it was read: every check that reads the coordinator's session ("its newest coordinator session", 0.5,
   5.4, 5.11) and 5.10's start time read only files since the start. The checks that ask whether any coordinator
   session ever held something (`anyCoordinatorEntry`, `anyCoordinatorFile`, `allCoordinatorFiles`: 5.12's wake,
   5.13's handoff, 5.14's `STEER_REVIEWER`, 5.19's coordinator refusal, 5.21's timeout) still read every file of every
   project, including those before the start; 5.22 and 5.23 have time bounds of their own. Change 2 names "the
   coordinator session a check reads", `## Risk` "the newest", and `## Out of scope` 5.14; at a0.5.3 the coordinators
   start again (`plan.md` → `## State`, the handover's act 4), so bounding those checks too would make 5.12, 5.13,
   5.19 and 5.21 need their steps again in the new sessions. `ticket.md` → Decision 2 narrows AC-3 to this scope (D-025);
   bounding the checks that read every file is for the first tag that changes a behaviour they check.
2. Nothing in this change is `unmeasured` by `plan.md` → `## Measurement`; whether the checks read right on the seat
   shows when block `coordinator` runs at a0.5.3.
3. Review round 1's note 1: the test "5.19: the refusal of crontab -e with a correction after it in the same tool
   result passes the job check" fails at `0bcc984` only on the `timeout 20 … </dev/null` form; its own mechanism, the
   text after the refusal's fixed words left out, the old `includes` accepted too. It guards the new anchoring.
4. Review round 1's note 2: the positive test "0.5, 5.4: a session file since the coordinator's start that holds an
   answer passes …" also passes at `0bcc984`, since its newer file is also the newest by mtime; the comment at
   `adrian-rebuild/tools/test-seat-check.mjs:2831` implies the failing contract of the older file tells the tools
   apart. The next change of this test gives the older file the later mtime and corrects the comment.
5. Review round 1's note 3: `sinceStart` parses each whole session file of the coordinator folder to read its first
   entry, so a non-JSON line in a file from before the start fails 0.5, 5.4 and 5.11 as well, naming the file; 5.10
   and `anyCoordinatorEntry` already parsed every file.
