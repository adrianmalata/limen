<!-- PL: Wynik R-059 (noc 1.12, przy `c21d4db`, szkic czterech przebiegów implementera): nowy moduł
`src/project/provider-usage.ts` (format, zapis, odczyt `~/.limen/usage.json` i `usageReset`), narzędzie timera
`seat/usage-poll.ts`, jednostki `limen-usage.service`/`.timer` instalowane razem z jednostkami sweepa, wznowienie po
limicie biorące reset ze świeżego odczytu zrobionego po zatrzymaniu (Decision 7), ostrzeżenie `Usage not read` z
nagłówkiem 99 znaków (Decision 6). Trzeci przebieg zrobił poprawki F1–F3 (Decision 8: `usagePollLines`, własny poll
status line do R-125 w `docs/jobs.md`, odczyt `usage.json` tylko gdy potrzebny); czwarty poprawki F4–F5 (Decision 9:
trzy komentarze nazywają własny poll status line do R-125, helper testu wznowień nazywa się `writeUsageReading`), bez
zmiany mechanizmu. Bramka sesji głównej na końcowym drzewie 1770/1770, `fails-before.mjs` exit 0 (15 testów pada przy
`HEAD`). -->

# R-059 outcome

## Done

The first implementer run made Changes 1–8 and stopped with `BLOCKED` on the width of Change 5's header; the second run
made the night defaults of `ticket.md` → `## Decisions` 6 and 7 on top of that working tree (item 9); the third run made
review round 1's findings F1–F3 of Decision 8 (item 10); the fourth run made review round 2's findings F4 and F5 of
Decision 9 (item 11). Items 1–8 describe the tree as it now stands.

1. `src/project/provider-usage.ts` (new, Change 1), the one module of `usage.json`: `USAGE_FILE`, `usageFile(folder =
   seatDir())`, the version-1 types (`UsageReading`, `UsageWindows`, `UsageWindow`, `UsageFailure`), `writeUsage(path,
   reading)` through `atomicWrite` (it makes the seat folder first with `makeDurableFolder`, for an account with no
   `~/.limen` yet), `readUsage(path = usageFile())` through `parseJson` with hand-written validators (undefined for
   ENOENT, the typed `BAD_DATA` for a text that is not version 1; Deviation 3 for other read failures), and
   `usageReset(reading, now, stoppedAt)` with `USAGE_FRESH_MS` = 10 minutes: null unless `0 ≤ now − readAt ≤ 10 min`
   and `readAt ≥ stoppedAt` (Decision 7); else the latest `resetsAt` of the windows at 100 or more, null when one of them
   has none, and `readAt` when none is at 100.
2. `seat/usage-poll.ts` (new, Change 2): `runUsagePoll(input)` with `args`, `credentials`, `fetch`, `now` and
   `seatFolder` in its input; the entry point (run only when executed, as `seat/sweep-units.ts`) gives
   `homedir()/.claude/.credentials.json`, the global `fetch`, `Date.now` and `seatDir()`. Subcommand `run` only (else
   exit 2 with the usage line). One run reads the earlier `usage.json`, then the login file through `parseJson`
   (`claudeAiOauth.accessToken`, `claudeAiOauth.expiresAt`), sends one `GET https://api.anthropic.com/api/oauth/usage`
   with `Authorization: Bearer <token>`, `anthropic-beta: oauth-2025-04-20` and `AbortSignal.timeout(10 s)`, reads the
   answer's `five_hour` and `seven_day` (`utilization` required, number ≥ 0; `resets_at` absent or null is no reset, a
   time is read with the new boundary validator `zonedTime`, Deviation 1), and writes the file as the ticket says.
   Codes and classes: `NO_CREDENTIALS`, `CREDENTIALS_UNREADABLE`, `NO_TOKEN`, `TOKEN_EXPIRED`, `TOKEN_REFUSED` (401,
   403) exit 4 with next "log in to Claude Code on this account"; `ENDPOINT_UNREACHABLE` (network, timeout),
   `ENDPOINT_STATUS` (429, 5xx, any other status), `ANSWER_INVALID` exit 3 with next "nothing: the timer runs the poll
   again within 2 minutes; to read now, node /opt/limen/seat/usage-poll.ts run"; a failed write of `usage.json` exit 4
   `USAGE_UNWRITTEN` (Deviation 2); any other exception exit 5. Its stdout line: `read the usage at <time>: 5-hour
   window 37% (resets <time>), 7-day window 12.5% (resets <time>)`, or `usage not read (<CODE>): <detail>; kept the
   reading of <readAt>, <n> minutes old` (or `no earlier reading is kept`); stderr on a failure `<CODE>: <detail>` and
   `next: …`. The token: a login file that does not read is named by its field and the expectation only, never by its
   text; once read, every stdout and stderr text and the failure detail written to the file have the token replaced by
   `<token>`, so an answer or an error that echoes it still shows none.
3. Units (Change 3), `src/platform/systemd-units.ts`: `USAGE_SERVICE`, `USAGE_TIMER`, `usageUnits(packageRoot)` with
   the sweep units' header; the package-root check is one function `unitRoot` for both pairs; `unitNames` phrases a list
   of units ("a, b, c and d"), used by `placeUnitFiles`' message (two names read as before) and the install's lines.
   `installSweepUnits` places the four files in one `placeUnitFiles` (one `systemd-analyze --user verify` of the four),
   reloads, enables `limen-sweep.timer` then `limen-usage.timer`; lines: `<four units> written in <folder> and
   verified; reloaded` (or `unchanged in <folder>`), `limen-sweep.timer enabled: the sweep runs every minute`,
   `limen-usage.timer enabled: the usage endpoint is read every 2 minutes`. `uninstallSweepUnits` disables both timers
   (each with today's rule: a failed disable of a timer whose file is gone and that is not active stops nothing, so a
   seat installed before the usage units is removed too), removes the present files of the four, reloads; line
   `removed <units> from <folder>; limen-sweep.timer and limen-usage.timer are not active; reloaded` (or `none of
   <four units> was in <folder>; …`). `seat/sweep-units.ts` renders and verifies the four; its line names the four.
4. The resume (Change 4): `quotaResume(record, usage = null)` and `owedWakeDue(owed, usage = null)`; the reset of the
   usage reading is used only where the record's own `resetAt` is null. `QuotaResume` gained `resetAt` (the reset it
   waits for) and `fromUsage`. `resumeAfterQuota` reads the file once per call (`usageReading`): undefined → today's
   rule; `BAD_DATA` or `USAGE_UNREADABLE` → today's rule and the line `the usage reading was not used: <message>`. Each
   job and each owed wake then takes its own reset from that one reading (`readingReset(reading, stoppedAt)`, Decision
   7): a job with its record's `finishedAt`, an owed wake with its `since`; under the job's lock the owed wake is checked
   again with the `since` it then holds, since the hook may owe it anew. A stale reading or one taken before the stop
   gives null, so today's rule. The task's second line is `The limit reset by <time>, as the usage reading showed.` for
   a usage reset, and `The limit reset at <time>.` as before for the provider's. No record field changes;
   `src/job/wake-text.ts` and `seat/alerts.ts` call as before (the default null). The step reads the file only when a
   record needs it (`needsReading`, item 10): with no such job or wake there is no reading and no line.
5. Status (Change 5): `usagePollLines()` in `src/project/summary.ts` (Change 5's `usageLines` until the third run,
   F1) beside `sweepLines()`, both through one private
   `userTimerProblems(timer, service)`; header `Usage not read (N); a job stopped with no reset time waits for the
   hourly rule until each is fixed:` (99 characters, as N is at most 2; Decision 6), then `  limen-usage.timer is not
   active; on the agents' account, install the sweep:` / `    limen seat sweep --install` and `  limen-usage.service
   failed; read why:` / `    journalctl --user -u limen-usage.service`. `limen status` prints it after `Sweep not
   working`; `limen seat sweep --status` (`src/runtime/sweeping.ts`) prints the sweep's lines or `limen-sweep.timer is
   active`, then the usage lines or `limen-usage.timer is active`.
6. Texts (Change 6): the comment of `limitReset` (`src/job/record.ts`) and the test comments of
   `test/job/record.test.ts`, `test/job/wake-text.test.ts` and `test/runtime/resuming.test.ts` name the usage reading
   of `src/project/provider-usage.ts`; the six `until` of `src/config.ts`, the expected values of
   `test/config.test.ts`, `docs/commands.md` (the exceptions' paragraph) and the comment of `seat/tool-outcome.ts` name
   R-126. No new comment holds a bare environment-name token.
7. Docs (Change 7): `docs/jobs.md` → "Subscription limit" (a new bullet "The usage reading", "Which jobs" and "Owed
   wakes" follow it; a reading counts only when taken after the job stopped, for an owed wake after `since`, Decision
   7; the status line's own poll until R-125 and the reading read only when a job or a wake needs it, item 10);
   `docs/seat/README.md` → "Sweep" (the usage units, `~/.limen/usage.json`, a reading at most 10 minutes old and
   taken after the stop, the status line's own poll until R-125, `Usage not read`, the install and `--status` steps) and
   its files line; `docs/commands.md` → the `--install`, `--uninstall` and `--status` sentences of "Seat sweep";
   `docs/seat/agent-setup.md` (Deviation 4).
8. Tests (Change 8): `test/project/provider-usage.test.ts` (new, 13 tests), `test/seat/usage-poll.test.ts` (new, 21:
   the success run and its line, a window without or with null `resets_at`, the request's URL, headers and signal,
   twelve failure-class tests that each keep the earlier reading, a failure with no earlier reading, an unreadable
   earlier file, `USAGE_UNWRITTEN`, the usage error, the token in no output or file, and the unreadable login file
   that shows none of its text), `test/platform/systemd-units.test.ts` (+5: both golden texts, their width, the root,
   `unitNames`), `test/cli/sweep.test.ts` (install and uninstall of four units, the install and removal on a seat with
   only the sweep's units, `--status` with both blocks and both active lines; the tests' user manager handles both
   timers), `test/seat/deploy.test.ts` (the check renders, verifies and names four), `test/runtime/resuming.test.ts`
   (+9: resumed 5 minutes after a fresh reading's reset and not before, not by a reading older than 10 minutes, not
   when the record holds its own reset, the task's text, the line of an unreadable file, no reading and no line in a
   run with no job or wake that needs one (item 10), not by a fresh reading taken
   before the job stopped, an owed wake released by a fresh reading, an owed wake not released by a fresh reading taken
   before it was owed; each test of the file runs with its own `LIMEN_HOME`, so none reads the machine's
   `~/.limen/usage.json`), `test/cli/status.test.ts` (+5: timer not active, service failed, both counted, every line of
   the warning at most 100 characters, no warning), `test/boundary.test.ts` (+2 for `zonedTime`, Deviation 1).
9. The second run (Decisions 6 and 7), each test written first and seen failing (`## Fails before`, second part):
   - Decision 6: the header text in `src/project/summary.ts`, `usageHeader` of `test/cli/status.test.ts` and the
     `--status` test of `test/cli/sweep.test.ts`; the new test "T-10: every line of the usage warning in limen status is
     at most 100 characters" runs `limen status` with both problems, which shows every line `usageLines` can give.
   - Decision 7: `usageReset` takes `stoppedAt` as a required third parameter; `src/runtime/resuming.ts` passes the
     reading, not one reset, to `dueResumes` and `releaseOwedWake` and computes each reset from its own stop;
     `src/job/quota.ts` keeps its signatures, and its two doc comments say the reading is taken after the stop. Tests:
     "a quota job with no reset time is not resumed by a fresh usage reading taken before the job stopped" and "an owed
     wake with no reset is not released by a fresh usage reading taken before it was owed" (the wake's job ended before
     the reading, so a step that took the job's `finishedAt` instead of `since` fails it), plus the unit test "usageReset
     gives null for a reading taken before the stop, and takes one taken at the stop"; the other `usageReset` tests
     pass a stop before every reading they make (`STOPPED`).
   - `docs/jobs.md` and `docs/seat/README.md` as in item 7; the header comment of `src/runtime/sweeping.ts`, which the
     first run had left with a short broken line, is wrapped again with its text unchanged.
10. The third run (Decision 8, review round 1's notes 1, 2 and 4):
   - F1: the warning's function of `src/project/summary.ts` is `usagePollLines`, a name no other file defines, since
     `src/parser.ts` exports its own `usageLines` (the help's usage lines); its callers in `src/project/summary.ts` and
     `src/runtime/sweeping.ts` and the comment above the T-10 test of `test/cli/status.test.ts` follow. No text it
     prints changed.
   - F2: `docs/jobs.md` → "The usage reading" no longer says "Nothing else in Limen calls the endpoint": besides the
     timer, the seat's Polish status line calls it with a poll of its own until R-125 moves it onto `usage.json` (a
     link to `docs/seat/README.md` → "Sweep", which says the same), and the two reach the seat together.
   - F3: `resumeAfterQuota` (`src/runtime/resuming.ts`) reads `usage.json` only when `needsReading` holds for one of
     the records it read: a job that `quotaResume` resumes by its fields whose record holds no reset, or an owed wake
     of a record not migrated whose turn's text named no reset (the conditions under which the step uses the reading).
     Else the run reads no file, so an unreadable one prints `the usage reading was not used: …` only in a run that
     needed it. A wake that the hook owes anew with no reset while a run that read no reading releases it gets the hour
     rule in that run (never an early release) and the next run's reading; `releaseOwedWake`'s comment says so. The
     file's header comment and `docs/jobs.md` (the line comes only from a run that needed the reading) follow. Test,
     written first and seen failing (`## Fails before`, third part): "a run with no quota job or owed wake that lacks a
     reset reads no usage reading, so an unreadable one prints no line": a quota job and an owed wake that each hold
     their own reset, not yet due, beside a `usage.json` that is not JSON, and the run prints nothing.
11. The fourth run (Decision 9, review round 2's notes 1 and 2), comments and a test helper's name only, no mechanism:
   - F4: three comments no longer say that the timer is the endpoint's only caller. The header of `seat/usage-poll.ts`
     (was "nothing else calls the endpoint"), the doc comment of `usageUnits` in `src/platform/systemd-units.ts` (was
     "the endpoint's one caller on the account") and the header of `src/project/provider-usage.ts` (was "the usage
     endpoint gets one request per 2 minutes") now say, as `docs/jobs.md` does since F2: besides the timer only the
     seat's Polish status line calls the endpoint, with a poll of its own until R-125 moves it onto `usage.json`; the
     timer and that move reach the seat together (D-174), so the seat never runs both polls. Each comment keeps its
     other sentences; "every reader" became "Limen's readers", since the status line reads no `usage.json` until R-125.
   - F5: the helper of `test/runtime/resuming.test.ts` that writes a reading as `usage.json` is `writeUsageReading`
     (was `usageFile`, the name of `src/project/provider-usage.ts`'s export that gives the path); its definition and its
     ten calls follow, and no test body or assertion changed. No other file defines or calls `writeUsageReading`.

## Proof

Fourth run (F4, F5), all from the repository root, at `HEAD` `c21d4db`, on the final tree of this run. As D-161 (a)
says, I ran the tests of the scope, `npx tsc --noEmit`, `check.mjs` and Biome, not the gate (AC-10) and not
`fails-before.mjs` (AC-9). F4 and F5 change comments and a test helper's name, not a mechanism, so no test fails first.

- AC-3, AC-4, AC-8, AC-1, AC-2 and the structure: `node --test --test-reporter=spec test/runtime/resuming.test.ts
  test/config.test.ts test/structure.test.ts test/references.test.ts test/seat/usage-poll.test.ts
  test/platform/systemd-units.test.ts test/project/provider-usage.test.ts`: exit 0; tests 168, pass 168, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-11 `npx biome check --error-on-warnings .`: exit 0 ("Checked 320 files in 658ms. No fixes applied.");
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0 ("Checked 36 files in 217ms. No fixes applied.");
  `node adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 433 files; ticket folders: 88; changes: 86 entries;
  0 errors"). Both ran after this file was written.
- AC-12 `git grep -n -e R-059 -- src/config.ts src/job/record.ts seat/tool-outcome.ts test/config.test.ts
  test/job/record.test.ts test/job/wake-text.test.ts test/runtime/resuming.test.ts docs/commands.md`: no line.
- F5: `grep -rn -w -l usageFile src seat test hook bin` lists only `src/project/provider-usage.ts` and its users
  `seat/usage-poll.ts`, `test/project/provider-usage.test.ts` and `test/seat/usage-poll.test.ts`; `grep -rn -w
  writeUsageReading src seat test hook bin docs` lists only `test/runtime/resuming.test.ts` (its definition and ten
  calls).
- Comment lines: `grep -n '.\{121,\}'` on the four files this run changed lists no comment line (only string lines of
  test names and texts in `test/runtime/resuming.test.ts` and one template line, `seat/usage-poll.ts:143`, none of them
  changed by this run). No comment of this run holds a bare environment-name token.

Third run, at `HEAD` `c21d4db`, on the final tree of that run, under D-161 (a) as well (not the gate, not
`fails-before.mjs`):

- AC-3, AC-5, AC-6, AC-8, AC-1 and the structure: `node --test test/runtime/resuming.test.ts test/cli/status.test.ts
  test/cli/sweep.test.ts test/config.test.ts test/structure.test.ts test/project/provider-usage.test.ts`: tests 209,
  pass 209, fail 0. With `test/references.test.ts` added (the new link of `docs/jobs.md`), `node --test
  --test-reporter=dot` on the seven files: exit 0, 213 tests, none failed.
- `node --test test/runtime/resuming.test.ts` after the F3 change: exit 0; tests 21, pass 21, fail 0.
- `npx tsc --noEmit`: exit 0, no output.
- AC-11 `npx biome check --error-on-warnings .`: exit 0 ("Checked 320 files in 710ms. No fixes applied.");
  `npx biome check --error-on-warnings adrian-rebuild`: exit 0 ("Checked 36 files … No fixes applied.");
  `node adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 433 files; ticket folders: 88; changes: 86 entries;
  0 errors"). Both ran after this file was written.
- AC-12 `git grep -n -e R-059 -- src/config.ts src/job/record.ts seat/tool-outcome.ts test/config.test.ts
  test/job/record.test.ts test/job/wake-text.test.ts test/runtime/resuming.test.ts docs/commands.md`: no line (the new
  test's comment cites T-01).
- F1: `grep -rn -w usageLines src test seat hook bin docs` lists only `src/parser.ts` and its caller `src/help.ts`;
  `usagePollLines` is defined once, in `src/project/summary.ts`.
- Comment lines: `grep -n -E '^.{121,}$'` on the files this run changed lists no comment line of mine (only those
  there at `HEAD`: `src/project/summary.ts:534`, `test/cli/status.test.ts:124`, `:248` and `:453`).

Second run, on its final tree:

- AC-1, AC-3, AC-4, AC-7 and the boundary: `node --test test/platform/systemd-units.test.ts test/seat/deploy.test.ts
  test/boundary.test.ts test/runtime/resuming.test.ts test/project/provider-usage.test.ts`: exit 0; tests 124, pass
  124, fail 0. After the last comment edit of `test/runtime/resuming.test.ts`, `node --test
  test/runtime/resuming.test.ts` again: exit 0; tests 20, pass 20, fail 0.
- AC-2, AC-8 and the other tests of the changed modules: `node --test test/config.test.ts test/seat/usage-poll.test.ts
  test/job/record.test.ts test/job/wake-text.test.ts test/seat/alerts.test.ts test/structure.test.ts
  test/references.test.ts`: exit 0; tests 237, pass 237, fail 0.
- AC-5: `node --test test/cli/sweep.test.ts`: exit 0; tests 46, pass 46, fail 0.
- AC-6, with the hook and the registry (`test/hook/wake.test.ts` imports the changed `src/job/quota.ts`; the registry's
  T-04 read test runs `limen status`): `node --test test/hook/wake.test.ts test/registry.test.ts
  test/cli/status.test.ts`: exit 0; tests 99, pass 99, fail 0 (`test/cli/status.test.ts` alone, before Biome's one-line
  layout of the new assertion: exit 0; tests 36, pass 36).
- `npx tsc --noEmit`: exit 0, no output (run again after the last source edit).
- AC-11 `npx biome check --error-on-warnings .`: exit 0 ("Checked 320 files … No fixes applied."; its first run asked
  for the new assertion on one line, which I changed by hand); `npx biome check --error-on-warnings adrian-rebuild`:
  exit 0; `node adrian-rebuild/tools/check.mjs`: exit 0 ("… PL summaries: 432 files; ticket folders: 88; changes: 86
  entries; 0 errors"). Biome on `adrian-rebuild` and `check.mjs` ran after this file was written.
- AC-12 `git grep -n -e R-059 -- src/config.ts src/job/record.ts seat/tool-outcome.ts test/config.test.ts
  test/job/record.test.ts test/job/wake-text.test.ts test/runtime/resuming.test.ts docs/commands.md`: no line (the
  second run's two test comments in `test/runtime/resuming.test.ts` cite A-016 (4) and D-097 (5) (h), not R-059).
- Comment lines: `grep -n -E '^.{121,}$'` on the files the second run changed lists no comment line of mine (the only
  comment lines it lists were there at `HEAD`: `src/project/summary.ts:534`, `test/cli/status.test.ts:124`, `:248` and
  `:453`).
- AC-13 (judgment), for the reviewer: `grep -rn 'api/oauth/usage' src hook seat` (not `git grep`: the new file is
  untracked) finds only `seat/usage-poll.ts:34` (`USAGE_URL`), run by `limen-usage.service` on its 2-minute timer; a
  usage reset enters only through `quotaResume`'s and `owedWakeDue`'s second argument, used only where the record's
  reset is null, from `usageReset`, which gives null for a reading older than 10 minutes or taken before the stop;
  nothing writes it into a record (`writeOwedWake` only removes `owedWake`); the token is only in the `Authorization`
  header (the test "the token is in no file, line or message of a run …").
- AC-9, AC-10: the main session's runs.

## Fails before

First run. The test of the mechanism the ticket changes, the resume, was written first and run against the source as
at `HEAD` (no source file changed yet):

- `node --test --test-reporter=spec test/runtime/resuming.test.ts` → exit 1; tests 18, pass 14, fail 4:
  ```
  ✖ a quota job with no reset time is resumed 5 minutes after the reset of a fresh usage reading, and not before
      actual: [ [ [], [] ], [] ],
      expected: [ [ [], [] ], [ 'resumed 2026-11-24-usage-00000001 after the subscription limit as 2026-11-24-resume-00000001, resume 1 of 3' ] ],
  ✖ the task of a resume by a usage reading names the reset it used and that the usage reading gave it
      actual: undefined,
      expected: 'The limit reset by 2026-12-01T04:25:45.383Z, as the usage reading showed. This job continues in the same session and worktree.',
  ✖ an unreadable usage reading leaves a quota job with no reset time where it is, and a line names the file
      actual: [ [], [] ],
      expected: [ [], [ 'the usage reading was not used: /tmp/limen-resuming-M0C0lp/home/.limen/usage.json: expected JSON, got "{ not json"' ] ],
  ✖ an owed wake with no reset is released 5 minutes after the reset of a fresh usage reading, before its hour
      actual: [ { since: '2026-12-01T04:35:45.568Z', resetAt: null }, [] ],
      expected: [ undefined, [ 'released the owed wake of 2026-11-24-owed-00000001' ] ],
  ```
  Each fails because the step at `HEAD` reads no usage reading. Two new tests pass at `HEAD` by design: they are the
  limits of the new rule ("not by a usage reading older than 10 minutes", "whose record holds a reset waits for it"),
  which hold today because no reading is used at all. Their comments were later changed to cite D-165, T-07 and T-01 in
  place of R-059 (AC-12); no test body changed after this run.
- `test/project/provider-usage.test.ts`, `test/seat/usage-poll.test.ts` and the new tests of
  `test/platform/systemd-units.test.ts`, `test/boundary.test.ts`, `test/cli/sweep.test.ts`,
  `test/seat/deploy.test.ts` and `test/cli/status.test.ts` were written after their code: at `HEAD` the modules and
  exports they import do not exist, and the units, lines and texts they assert are not there.

Second run (Decisions 6 and 7). Each new test was written first and run against the first run's working tree, before
any source file of the second run changed:

- Decision 7, `node --test test/runtime/resuming.test.ts` → exit 1; tests 20, pass 18, fail 2:
  ```
  ✖ a quota job with no reset time is not resumed by a fresh usage reading taken before the job stopped
    + actual - expected
  +   [ { engine: 'pi', instruction: [ 'Limen resumed job 2026-11-24-before-00000001 after the subscription limit
  +       stopped it: resume 1 of 3 (ticket F012).\nThe limit reset by 2026-12-01T05:10:38.714Z, as the usage reading
  +       showed. …' ], label: 'fix login · F012 · resume 1', … quotaAttempt: 1, thinking: 'high' } ],
  +   [ 'resumed 2026-11-24-before-00000001 after the subscription limit as 2026-11-24-resume-00000001, resume 1 of 3' ]
  -   [],
  -   []
  ✖ an owed wake with no reset is not released by a fresh usage reading taken before it was owed
    + actual - expected
  +   undefined,
  +   [ 'released the owed wake of 2026-11-24-owed-00000002' ]
  -   { resetAt: null, since: '2026-12-01T05:13:38.917Z' },
  -   []
  ```
  (the first diff is shortened: the request's other fields are the job's route). Each fails because the step took
  the reading's own time, from before the stop, as the reset (a reading with no full window), so the job was resumed
  and the wake released at once.
- Decision 7, `node --test test/project/provider-usage.test.ts` → exit 1; tests 13, pass 12, fail 1:
  ```
  ✖ usageReset gives null for a reading taken before the stop, and takes one taken at the stop
    + actual - expected
      [
    -   null,
        '2026-12-01T11:57:00.000Z',
    +   '2026-12-01T11:57:00.000Z'
      ]
  ```
  `usageReset` took no time of the stop, so the reading before it gave its own time.
- Decision 6, `node --test test/cli/status.test.ts` → exit 1; tests 36, pass 35, fail 1:
  ```
  ✖ T-10: every line of the usage warning in limen status is at most 100 characters
    + actual - expected
      [
        5,
    +   [
    +     'Usage not read (2); a job stopped by the limit with no reset time waits for the hourly rule until each is fixed:'
    +   ]
    -   []
      ]
  ```
  The header of the first run was 112 characters.

Third run (Decision 8, F3). The new test was written first and run against the second run's working tree, before any
source file of the third run changed:

- `node --test --test-reporter=spec test/runtime/resuming.test.ts` → exit 1; tests 21, pass 20, fail 1:
  ```
  ✖ a run with no quota job or owed wake that lacks a reset reads no usage reading, so an unreadable one prints no line
    AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
    + actual - expected

      [
        [],
    +   [
    +     'the usage reading was not used: /tmp/limen-resuming-5ZEUpC/home/.limen/usage.json: expected JSON, got "{ not json"'
    +   ]
    -   []
      ]
  ```
  The step read `usage.json` at every run, so the unreadable file gave its line in a run whose jobs each held their own
  reset. F1 and F2 change a name and a sentence, not a mechanism, so they have no test that fails first.

Fourth run (Decision 9, F4 and F5): three comments and a test helper's name, not a mechanism, so no test fails first.

The main session's run (AC-9) on the final tree, after F1–F5 (the same counts after F1–F3): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-059.fails` → exit 0 (`fails-before: test/boundary.test.ts, test/cli/status.test.ts,
test/cli/sweep.test.ts, test/config.test.ts, test/job/record.test.ts, test/job/wake-text.test.ts,
test/platform/systemd-units.test.ts, test/runtime/resuming.test.ts, test/seat/deploy.test.ts,
test/project/provider-usage.test.ts, test/seat/usage-poll.test.ts fail at HEAD (exit 1)`). It ran the eleven new and
changed test files against `HEAD`'s code: tests 137, pass 122, fail 15 (before F1–F3: 136, 121, 15; F3's new test
passes at `HEAD`, which reads no usage file at all, and failed against the tree before F3, above). From that file,
every failing test; six entries
are files that fail to load at `HEAD`, for the modules and exports they import (`zonedTime`, the usage units, the usage
module and the tool), and `test/job/record.test.ts` and `test/job/wake-text.test.ts` changed only comments, so they
pass there. Decision 7's two resume tests pass at `HEAD` too, which reads no usage at all; they failed against the
first run's tree (above):

```
✖ test/boundary.test.ts
✖ R-059: limen status warns that limen-usage.timer is not active and names the install on the agents' account
✖ R-059: limen status warns that limen-usage.service failed and names where to read why
✖ R-059: limen status counts both problems of the usage poll, a timer not active and a failed service
✖ T-10: every line of the usage warning in limen status is at most 100 characters
✖ test/cli/sweep.test.ts
✖ each exception names the ticket that ends it and whether it crosses into a job, and each removed name the place that replaces it
✖ test/platform/systemd-units.test.ts
✖ test/project/provider-usage.test.ts
✖ a quota job with no reset time is resumed 5 minutes after the reset of a fresh usage reading, and not before
✖ the task of a resume by a usage reading names the reset it used and that the usage reading gave it
✖ an unreadable usage reading leaves a quota job with no reset time where it is, and a line names the file
✖ an owed wake with no reset is released 5 minutes after the reset of a fresh usage reading, before its hour
✖ test/seat/deploy.test.ts
✖ test/seat/usage-poll.test.ts
```

The main session's gate (AC-10) on the final tree: `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-059.gate` → exit 0; tests 1770, pass 1770, fail 0 (383.1 s); after F1–F3, 1770/1770
(382.6 s); before them, 1769/1769 (377.7 s).

## Deviations from the ticket

1. `src/boundary.ts` gains `zonedTime` (with two tests in `test/boundary.test.ts`): the endpoint writes `resets_at` as
   an RFC 3339 time with microseconds and an offset (the form the status line's `new Date(…)` reads), which `isoTime`
   refuses, and the scan of `test/structure.test.ts` keeps the ISO time's pattern in `src/boundary.ts` alone, so the
   validator lives there. It gives the ISO time of the same instant, cut to the millisecond, and checks the day, the
   time of day and the offset.
2. Added failure codes the ticket does not list: a failed write of `usage.json` exits 4 (`USAGE_UNWRITTEN`, the file
   system, T-02); a wrong subcommand exits 2; an unexpected exception exits 5, as `seat/alerts.ts` does.
3. `readUsage` gives undefined for a missing file and `BAD_DATA` for a text that does not parse, as the ticket says,
   and also a typed `USAGE_UNREADABLE` (class environment) for any other failure to read it, such as a folder at the
   path or no right to read it, so a file system fault is named and not taken for "no file" (T-01); the resume treats it
   as an unreadable file (today's rule and its line).
4. `docs/seat/agent-setup.md` step 8's check now names `limen-usage.timer is active` too, since Change 5 changes what
   `--status` prints and the step would otherwise be false. `src/runtime/sweeping.ts` changed for the `--status` of
   Change 5 (not named as a file in `## Change`).
5. Decision 7 names the record's `finishedAt` as a job's stop; its type is `string | null`. The move to a terminal
   state writes it (`changed` in `src/job/record.ts`), every writer of a `failed` record goes through that move
   (`finalizeJob`), and no caller passes `finishedAt` itself, so every job the step can resume holds one (a migrated
   record, which may not, is never resumed). The type's null is handled as "no usage reset" (today's rule), not as a
   case the record lacks, so I did not stop with `BLOCKED`.
6. A reading of Decision 8 (F3), not a departure from it: "a `quota` job … whose record holds no reset" is read as a
   job that the step's own rule `quotaResume` resumes by its fields (failed, kind `quota`, not migrated, landed or
   abandoned, below the cap of 3) with a null reset, and "an owed wake" as one of a record not migrated, as
   `releaseOwedWake` requires. A closed, migrated or exhausted job with no reset reads no file, since the step uses no
   reading for it; the reading's use stays as it was for every job that needs it.

## Unmeasured

- Whether a job that the limit stopped with no readable reset is resumed on the seat, and how many resumes stop on
  the limit again (Risk 1): `unmeasured`, M-11 (failure kinds and rounds per ticket, A-016).
- The real answer's field names against the fixture, and one request per 2 minutes on the account: `unmeasured`
  here; seat step 5.18 (no M-NN).

## Open points

1. Answered: the first run's `BLOCKED` question (Change 5's header was 112 characters against T-10's 100) is settled by
   Decision 6, a night default for Adrian to confirm in the morning; the header is 99 characters and a test holds every
   line of the warning to 100.
2. Closed: T-04's dated line named "two 3 s probes of user units, R-032" among `limen status`'s bounded readings, and
   Change 5 adds two more of the same bound (`is-active limen-usage.timer`, `is-failed limen-usage.service`); the main
   session added the dated line of 2026-12-01 under D-107 (3) that names the two new probes, four in all (`review.md`
   → Round 1, note 3).
3. Closed by Decision 8 (F1): the warning's function was Change 5's `usageLines`, the name of an export of
   `src/parser.ts` with another meaning (T-18, T-25); it is now `usagePollLines` (item 10).
4. Closed by Decision 7: a reading taken before a job stopped could give its resume an early time (a reading at 09:59
   with no full window gave `readAt`, so a job stopped at 10:00 with no reset was due at 10:04). `usageReset` now gives
   null for such a reading, for a job and for an owed wake, and the next reading, at most 2 minutes later, serves
   instead. Decision 7 calls this point the implementer's "Open point 3"; the first run's draft numbered it 4.
5. Review round 3, note 2 (D-092; the rounds of fixes are spent): the header of `src/platform/systemd-units.ts` still
   says the install "starts the one poller of the usage endpoint (D-165)", D-165's wording for Limen's poller, while
   the status line polls the endpoint itself until R-125; R-125, which reaches the seat with this ticket (D-174), makes
   the sentence exact.
6. Review round 3, note 3, for seat step 5.18: the poll takes a missing or `null` `five_hour` or `seven_day` window as
   `ANSWER_INVALID` (Change 2: `utilization` required), while today's status line accepts it; if a real answer lacks a
   window, the account gets no fresh reading and the resume keeps today's rules. Step 5.18 compares one real answer's
   field names with the fixture (`## Risk`), which shows it.
