<!-- PL: Wynik R-219 (15.12, szkic implementera): estymata ticketu znaczy czas pracy (przebiegi jobów, recenzje i
kryteria z rekordów), przyjmuje minuty `<n>m`, a `limen ticket new --estimate` czyta same rekordy (bez transkryptów),
pokazuje do 10 ostatnio zamkniętych ticketów z ich czasem pracy i kończy ticket sekcją `## Estimate` z komentarzem.
Reguła `ticket.estimate-basis` wymaga podstawy przy pierwszym commicie estymaty, a `limen forecast` liczy błąd estymat
względem czasu pracy. Runda 2 (Decyzja 5): lista czyta projekt z `LIMEN_CONTEXT_ROOT` (inaczej `limenRoot`), a nie
checkout joba, i komentarz `heldAtHead` mówi o podstawie. Testy padały przed zmianą; po zmianie AC-1–AC-5 przechodzą,
bramka zielona. Stan: zamknięty, recenzja PASS w rundzie 2; uwagi o korzeniu projektu w otwartych punktach. -->

# R-219 outcome

## What was done

1. **Tests first** (Change 1), written and run on the unchanged tree before any code changed (see Failing before the
   change).
   - `test/cli/ticket.test.ts`:
     - `ticket new --estimate 45m` writes `estimate: 45m`. `BAD_ESTIMATE` for `0m`, `90s` and `1.5h`: exit 2, the
       snapshot identical, and the message names the new form `<n>m, <n>h or <n>d, such as 45m, 6h or 2d`.
     - A golden test of the whole output of `ticket new "Imports read their dates in UTC" --estimate 3h` on a plant
       whose records hold five closed tickets:
       - F002 (2h): a worker's 90 minutes, its criteria run's 10 and its reviewer's 20, so 2 h 00;
       - F003 (no estimate): a worker's 45 minutes, closed by `limen ticket done` (a day-only land);
       - F004 (1d, a 75-character title): two lands of 3 and 2 hours;
       - F005: a migrated worker;
       - F006: no land.
       A land of the active F001 is not listed. The output, after the path:
       ```
       Work time (job runs, reviews and checks) of closed tickets, the last landed first:
         F003  0 h 45  no estimate  A hand close counts the work of its job
         F004  5 h 00  1d           Large exports split into parts so that no part passes the mail server…
         F002  2 h 00  2h           Exports write their dates in UTC
       2 closed tickets have no work time: no land, or a migrated job or another part unknown
       write the estimate's basis in its ## Estimate, then limen ticket commit F007
       ```
       `next` is `limen ticket commit F007`.
     - The new ticket ends with `## Estimate` and only its placeholder comment.
     - The limit: 12 closed tickets with a work time, F013 landed first. The list names F012 to F003, the latest 10 by
       their land, not by their number, then `  2 earlier closed tickets with a work time` (Deviation 3).
     - No closed ticket with a work time: one line says so, the count line follows, and the ticket is written.
     - A record that does not parse is named on `Not read: 1 record that does not parse (limen status --all)`, and the
       ticket is written (Deviation 4).
     - `NOT_MIGRATED`: exit 4, `next` `limen migrate --dry-run`, the snapshot identical.
     - Without `--estimate`: the path alone, `next` null, no `## Estimate`.
     - `ticket.estimate-basis`:
       - `ticket commit` of a new ticket with an estimate and only the placeholder, or with no `## Estimate`, exits 1
         with `TICKET_CHECK_FAILED` and the rule's line at line 3, with its fix;
       - with a basis line beside the placeholder it commits;
       - a ticket HEAD holds with an estimate and no `## Estimate` commits an edit of its Outcome;
       - `ticket check` of a branch that adds a ticket with an estimate and no `## Estimate` exits 1 with the rule's
         line (a test the ticket does not list; it shows that the rule runs where T-22's rules run).
     - Two existing tests now write a basis, since their tickets' estimates are first commits (Deviation 5).
   - `test/job/statistics.test.ts`: a land's work time is the sum of `runs`, `review` and `checks` without its queue
     and its owner wait; it is unknown when one part is (a migrated job); a land by `limen ticket done` has a work time
     and no lead time. Two tests of `closedWorkTimes`:
     - the sum over every land of a closed ticket, a `ticket done` land included, with the time of its last land;
     - no work time with no land or with one land unknown, and an open ticket is no closed one.
   - `test/job/forecasting.test.ts`: the error is the median of work time over estimate, with `m`, `h` and `d`
     (90m against 135 minutes is 1.5). A closed ticket with an estimate and no work time is left out and counted in
     `noWorkTime`. The old test of a ticket's two lands from earliest start to last land is replaced by the statistics
     test of the sum.
   - `test/cli/forecast.test.ts`: F002's estimate is `120m`. The golden tail is
     `Estimates (5 tickets): median work time over estimate 1.0 · a day counts 24 hours of work time`, and the
     `Not read:` line gains `  the work time of 1 closed ticket with an estimate` (F007's migrated job).
   - `test/limit-registry.test.ts`: the registry holds `estimate-tickets`, 10 tickets, at `ESTIMATE_TICKETS` of
     `src/spec/ticket-folders.ts`, source T-10.
   - `test/spec/front-matter.test.ts` (Deviation 6): the reader keeps `45m`, refuses `0m` and `90s`, and its fix names
     `<n>m, <n>h or <n>d`.
2. **`src/spec/tickets.ts`** (Change 2): `ESTIMATE` is `/^[1-9]\d*[mhd]$/`. `ESTIMATE_FORM` is
   `<n>m, <n>h or <n>d, such as 45m, 6h or 2d`. The comments of `ESTIMATE` and of `TicketRecord.estimate` say it is the
   expected work time. The reader's `ticket.bad-field` text names minutes and work time. Two new constants are shared
   by the writer and the rule: `ESTIMATE_SECTION` (`Estimate`) and `ESTIMATE_BASIS` (the basis's words of Change 6).
3. **`src/job/statistics.ts`** (Change 3).
   - `workParts(land)` computes `runs`, `review` and `checks` in one place (T-25 (2)), and `leadTimeOf` spreads them.
     `workTimeOf(land)` is their sum, undefined when one is unknown, and needs no land time. `limen stats`' tests pass
     as they are.
   - `closedWorkTimes(tickets, lands)` gives each ticket in `done/` its work time and the time of its last land:
     - the work time is the sum over the lands `landTicket` names it in;
     - both are undefined with no land, and the work time is undefined when one land's work time is.
   - `readJobRecords(root, questions)` reads the records alone, those of the archive included, with no transcript and
     no price file (R-146 OP 1). `readJob` with no price list returns the record alone. The questions are read only with
     `"read"`. `readStatistics` keeps its read and shares `readQuestions` with it. The function is not named
     `readRecords`, since `src/picture/picture-model.ts` declares a function of that name (T-18).
4. **`src/job/forecasting.ts`** (Change 4).
   - `projectForecast` reads `readJobRecords(root, "read")`, since the owner waits need the questions, so it no longer
     reads a price file or transcripts.
   - `estimateError(closed)` takes `closedWorkTimes`. It returns the count and the median of work time over estimate,
     and `noWorkTime`, the closed tickets with an estimate and no work time.
   - `estimateTime` reads `m`, `h` and `d` from one map.
   - The line is `Estimates (<n> tickets): median work time over estimate <x> · a day counts 24 hours of work time`,
     or `Estimates: none of the closed tickets with a work time has one`.
   - `Not read:` adds `the work time of <n> closed ticket(s) with an estimate`.
   - The percentiles and the simulation do not change.
5. **`src/spec/ticket-folders.ts`** (Change 5).
   - `newTicket` checks the estimate's form first. With `--estimate` it then reads the records and the tickets
     (`closedWorkLines`) before `writeNewTicket` writes anything.
   - `closedWorkLines` orders the tickets with a work time by their last land (the number breaks a tie) and keeps
     `ESTIMATE_TICKETS`. `workLines` aligns the columns and cuts each title with `fitted` to `WIDTH`.
   - `Not read:` comes from `readParts` with no transcript lines and no question files. The lines pass through
     `wrappedView` (T-10).
   - `writeNewTicket` appends `## Estimate` with the one line
     `<!-- The estimate's basis: the parts that change, and the closed tickets it compares with (FNNN) and their work time. -->`
     only when the request has an estimate. The ticket of `limen decide --answers` passes none.
   - `newTicketSuccess` prints the path, the lines, then `write the estimate's basis in its ## Estimate, then limen
     ticket commit FNNN`. With `--survey` too, both steps join on that line.
   - `BAD_ESTIMATE`'s message names the work time.
6. **`src/spec/ticket-rules.ts`, `src/spec/ticket-check.ts`** (Change 6).
   - `TicketRule` gains `estimate-basis`.
   - `estimateBasis(text)` sits beside `keptEstimate` and shares its `estimateLine`. It refuses a text whose front
     matter holds an estimate and whose `## Estimate`, after HTML comments (an unclosed one runs to the end) are taken
     out, holds no character that is not a blank.
   - It refuses at the `estimate:` key's line with the fragment `estimate: <value>`, the problem `the estimate has no
     basis: the ticket has no ## Estimate` or `…: ## Estimate holds no line outside an HTML comment`, and the ticket's
     fix.
   - `checkTicketText` runs it only where T-22's rules run (an open ticket whose text changed) and with no `held`.
7. **`src/registry.ts`, `src/limit-registry.ts`** (Change 7): `--estimate` takes `Nm|Nh|Nd` (Deviation 1 for its
   text). The limit `estimate-tickets` is 10 tickets at `ESTIMATE_TICKETS`, source T-10, with its CLI test.
8. **Docs** (Change 8).
   - `docs/jobs.md`: the key `estimate` (work time, `<n>m`, the `## Estimate` section). The Check bullet says a first
     estimate needs its basis. The body rules gain `ticket.estimate-basis`.
   - `docs/commands.md`: the usage line `[--estimate Nm|Nh|Nd]`. The `--estimate` sentences give the new form, the
     records read, the list and `next`. `ticket commit`'s refusals gain `ticket.estimate-basis`.
   - `docs/setup.md`: the limits table regenerated with `limitTable()`, one new row. The registry sections of
     `docs/commands.md` regenerated with `docsSections()` are unchanged, since `ticket new` is abbreviated in the general
     help.
   - The comments in `src/` that gave the old meaning now say work time: `ESTIMATE`, `TicketRecord.estimate`, the
     forecast's module header, `DAY_MS` and `estimateError`.

## Proof

Run from the repository root on the working tree, `HEAD` `022cb6c5`. Per D-161 (a) the full gate is the main
session's.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/cli/ticket.test.ts test/cli/forecast.test.ts` (AC-1) | 0 | 133 tests, 133 pass |
| `node --test test/job/statistics.test.ts test/job/forecasting.test.ts test/spec/tickets.test.ts test/spec/ticket-rules.test.ts` (AC-2) | 0 | 65 tests, 65 pass |
| `node --test test/cli/stats.test.ts test/limit-registry.test.ts test/registry.test.ts test/help.test.ts test/structure.test.ts` (AC-3) | 0 | 201 tests, 201 pass |
| `npx tsc --noEmit` (AC-4) | 0 | no output |
| `npx biome check --error-on-warnings` on the 13 files of AC-5 | 0 | 13 files, no fixes |
| `npx biome check --error-on-warnings .` | 0 | 518 files, no fixes |
| `node --test 'test/spec/*.test.ts' 'test/job/*.test.ts' test/operation.test.ts test/bin/limen-group-fixture.test.ts` (the other importers of the changed modules) | 0 | 631 tests, 631 pass |
| `node --test test/cli/decide.test.ts` (the other caller of `writeNewTicket`) | 0 | 39 tests, 39 pass |
| `node --test test/references.test.ts test/boundary.test.ts` (the comment-reference scan over the new comments) | 0 | 46 tests, 46 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

AC-6 (judgment):
- The estimate is work time wherever it is defined, read or described:
  - `ESTIMATE` and `TicketRecord.estimate` in `src/spec/tickets.ts`, and the reader's `ticket.bad-field` text;
  - `BAD_ESTIMATE`'s message and `--estimate`'s help text;
  - the forecast's `estimateError`, its line and its module header;
  - `docs/jobs.md` and `docs/commands.md`.
  No text still calls it the time from start to land.
- `workParts` in `src/job/statistics.ts` is the one computation of `runs`, `review` and `checks`. `leadTimeOf`,
  `workTimeOf` and through it `closedWorkTimes` all take it.

## Failing before the change

All new and changed tests were written first and run on the unchanged tree (`HEAD` `022cb6c5`):

```
node --test --test-concurrency=4 --test-timeout=180000 test/cli/ticket.test.ts test/cli/forecast.test.ts \
  test/job/statistics.test.ts test/job/forecasting.test.ts test/limit-registry.test.ts test/spec/front-matter.test.ts
exit 1 · tests 209 · pass 181 · fail 28
✖ ticket new --estimate 3h lists the closed tickets by work time, the last landed first, counts those with none, and names ticket commit in next
  +     next: null
  -     next: 'limen ticket commit F007'
  -     'Work time (job runs, reviews and checks) of closed tickets, the last landed first:', …
✖ ticket new --estimate 45m writes the estimate in whole minutes after the opened date in the new ticket's front matter
  ENOENT … '--estimate takes the expected time from the ticket's start to its land as <n>h or <n>d, such as 6h or 3d, not "45m"'
✖ BAD_ESTIMATE: ticket new --estimate 0m | 90s | 1.5h exits 2, names the form in whole minutes, hours or days, … (3 tests)
  +   false,
  -   true,      (the message names <n>h or <n>d)
✖ ticket new --estimate ends the new ticket with a ## Estimate section that holds only its placeholder
✖ ticket new --estimate lists the 10 closed tickets last landed, by their land rather than their number, and counts the 2 earlier ones
✖ ticket new --estimate with no closed ticket that has a work time says so in one line and writes the ticket
✖ ticket new --estimate names a record that does not parse on a Not read line and writes the ticket
✖ TICKET_CHECK_FAILED: ticket commit of a new ticket with an estimate and no ## Estimate exits 1, names ticket.estimate-basis … (and its placeholder variant)
  +   0,
  -   1,
  +     class: 'ok', …
✖ TICKET_CHECK_FAILED: ticket check of a branch that adds a ticket with an estimate and no ## Estimate exits 1, lists ticket.estimate-basis, …
✖ ticket commit of a new ticket with an estimate commits it once its ## Estimate holds a basis beside the placeholder
✖ limen forecast: the project's … | one ticket … | two tickets … | --milestone … (4 golden tests)
  +   'Estimates (5 tickets): median lead time over estimate 1.2 · a day counts 24 hours of elapsed time',
  -   'Estimates (5 tickets): median work time over estimate 1.0 · a day counts 24 hours of work time',
  -   '  the work time of 1 closed ticket with an estimate',
✖ test/job/statistics.test.ts
  SyntaxError: The requested module '../../src/job/statistics.ts' does not provide an export named 'closedWorkTimes'
✖ the estimates' error is the median of work time over estimate, with m as a minute, h as an hour and d as 24 hours
✖ the estimates' error leaves out a closed ticket with an estimate and no work time, and counts it apart
  TypeError [Error]: estimates is not iterable
✖ the registry holds estimate-tickets, 10 tickets, enforced by ESTIMATE_TICKETS of src/spec/ticket-folders.ts
  +   undefined, …
  -   10,
  -   'tickets',
✖ T-12: the parser reads estimate, a ticket key, and the reader keeps 45m, 6h and 3d as written
✖ T-12: the reader refuses the estimate "0h" | "0m" | "90s" | "1.5d" | "6 h" | "2w" … (6 tests: the fix names <n>h or <n>d)
```

That run had the damaged record in `.limen/jobs/`. Its test then moved the record to the job archive (Deviation 4).
At `HEAD` the moved test still fails, since `ticket new --estimate` printed the path alone. The statistics file fails
on its import, since `workTimeOf` and `closedWorkTimes` do not exist at `HEAD`.

These new or changed tests pass at `HEAD` too. They guard behaviour that stays:
- `NOT_MIGRATED: ticket new --estimate …`: the ticket numbering already lists `.limen/jobs/` and refuses an older
  folder (`src/spec/series.ts`, `jobFoldersSync`).
- `ticket new without --estimate prints the path alone …`.
- `ticket commit of a ticket HEAD holds with an estimate and no ## Estimate commits an edit of its Outcome`.
- The two existing tests that now write a basis.

## Deviations from the ticket

1. **`--estimate`'s help text leaves out "such as 45m, 6h or 2d".** Change 7's text is 114 characters. A flag's
   description goes on its own line after 6 blanks, so it may be at most 94, and `T-10: no line of the general help or
   of any command's help is wider than 100 characters` (`test/help.test.ts`, AC-3) failed with it. The text is "the
   expected work time of its job runs, reviews and checks, in whole minutes, hours or days" (91). The value `Nm|Nh|Nd`
   shows the units, and `BAD_ESTIMATE` names the examples. A comment in the registry entry says why.
2. **The output of `ticket new --estimate` starts with the ticket's path**, then the heading line of Change 1. Every
   `ticket new` prints its path first (Fact 1), and the coordinator edits the ticket at that path. The path line is not
   wrapped, as today: a path has no blank to wrap at.
3. **A cut list adds one line**, `  <n> earlier closed ticket(s) with a work time`, after the listed tickets, as the
   board's Proven counts its earlier tickets. T-10 says a cut says how much it left out. The golden test of Change 1 has
   no cut, so it has no such line.
4. **The test of a record that does not parse puts it in the job archive (`.limen/archive/2026-11/`).** `limen ticket
   new` already refuses with `BAD_DATA` (exit 4) when `.limen/jobs/` holds a record that does not parse, with or without
   `--estimate`, before this change: the numbering reads each job's label (`src/spec/series.ts:156-157`). The list reads
   the archive and the numbering does not, so there the record is named on `Not read:` and the ticket is written. The
   numbering is out of this ticket's scope (Open point 1).
5. **Existing tests that change.**
   - "ticket commit of a planned ticket HEAD does not hold yet commits the estimate written in it by hand" now writes a
     basis, and its name ends "with its basis".
   - "ticket check passes a branch that adds a ticket with an estimate" now has a basis, and its name ends "and its
     basis".
   - The title of the `BAD_ESTIMATE` test of `6` says "no m, h or d".
   - The forecast fixture's F002 estimate is `120m`, so the golden tests read a minute estimate.
6. **`test/spec/front-matter.test.ts`**, which Change 1 does not name, changes: its estimate tests read and refuse the
   form of Change 2, and its comment gives the work-time meaning.

## Open points

1. A record of `.limen/jobs/` that does not parse makes every `limen ticket new` refuse with `BAD_DATA`. The cause is
   the numbering's label read, `src/spec/series.ts:156-157`, which predates this ticket. The list's `Not read:` names
   such a record only where the numbering does not read it (the archive). The ticket expects a damaged record to be
   named while the ticket is still written. Meeting that for `.limen/jobs/` would change the numbering's error policy
   (T-01), which is another ticket's decision.
2. The comment of `heldAtHead` (`src/spec/ticket-moves.ts:636-637`) still says a first commit "takes any estimate".
   That stays true of the value, but the basis is now required too. The file is outside this ticket's Change. Closed
   in round 2 by Decision 5 (b).
3. **unmeasured** (M-06): the list on a real project's history. Its work times are the M-06 parts `runs`, `review`
   and `checks` that `limen stats` reads on the seat. At a1.0.0 the migrated records give none, so the count line is
   all the list shows (the ticket's Risk). No `## Measurement` entry measures whether the bases the coordinator writes
   are useful. That is judgment (V-1).

## Round 2 (Decision 5)

Only the two fixes of Decision 5, on the working tree that held round 1's change at `HEAD` `022cb6c5`.

### What was done

1. **(a) The list reads the project, never the job's checkout** (`src/spec/ticket-folders.ts`, `newTicket`).
   - With `--estimate`, `closedWorkLines` now takes `transport("LIMEN_CONTEXT_ROOT") ?? limenRoot(cwd)` in place of
     `repoRoot(cwd)`. In a job's worktree, the closed tickets and the job records come from the project that
     `LIMEN_CONTEXT_ROOT` names. The numbering's `plant` in `writeNewTicket` reads the job folders from the same
     place. Outside a job they come from `limenRoot(cwd)`.
   - The root is computed only with `--estimate`, so `ticket new` without the flag calls nothing new (Change 5:
     "Without `--estimate` nothing of this runs").
   - `newTicket`'s comment says where the list reads and why.
   - New test in `test/cli/ticket.test.ts`: "ticket new --estimate in another checkout lists the closed tickets of the
     project that LIMEN_CONTEXT_ROOT names".
     - It writes `closedHistory` in the plant's checkout. The closed tickets stay uncommitted, so a checkout at `HEAD`
       holds none of them, and none of the records.
     - It adds a detached worktree at `HEAD` beside the plant, as the picture test of a linked worktree does
       (`test/cli/picture.test.ts`).
     - It runs `ticket new "Imports read their dates in UTC" --estimate 3h` there, with `LIMEN_CONTEXT_ROOT` naming
       the plant.
     - It asserts exit 0, the listed numbers `F003`, `F004` and `F002` (from the records), and the line
       `2 closed tickets have no work time: …` (the closed tickets F005 and F006).
2. **(b) `heldAtHead`'s comment** (`src/spec/ticket-moves.ts`). It now ends: "none when HEAD holds no ticket of the
   number, whose first commit takes any estimate with its basis in its `## Estimate` (`ticket.estimate-basis`, R-219
   Change 6)". This closes round 1's Open point 2.

### Proof

Run from the repository root on the working tree, `HEAD` `022cb6c5`. Per D-161 (a) the full gate is the main
session's.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/cli/ticket.test.ts test/cli/forecast.test.ts` (AC-1) | 0 | 134 tests, 134 pass |
| `node --test test/job/statistics.test.ts test/job/forecasting.test.ts test/spec/tickets.test.ts test/spec/ticket-rules.test.ts` (AC-2) | 0 | 65 tests, 65 pass |
| `node --test test/cli/stats.test.ts test/limit-registry.test.ts test/registry.test.ts test/help.test.ts test/structure.test.ts` (AC-3) | 0 | 201 tests, 201 pass |
| `npx tsc --noEmit` (AC-4) | 0 | no output |
| `npx biome check --error-on-warnings` on the 13 files of AC-5 and `src/spec/ticket-moves.ts` | 0 | 14 files, no fixes |
| `node --test test/operation.test.ts` (the other test that imports `src/spec/ticket-folders.ts`) | 0 | 21 tests, 21 pass |
| `node --test test/references.test.ts test/boundary.test.ts` (the comment-reference scan over the new comments) | 0 | 46 tests, 46 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | no fixes |

### Failing before the fix

The new test, written first and run on round 1's tree before (a)'s fix:

```
node --test --test-name-pattern='in another checkout lists the closed tickets' test/cli/ticket.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ ticket new --estimate in another checkout lists the closed tickets of the project that LIMEN_CONTEXT_ROOT names
  AssertionError [ERR_ASSERTION]: Expected values to be strictly deep-equal:
  + actual - expected
    [
      0,
  +   [],
  +   []
  -   [
  -     'F003',
  -     'F004',
  -     'F002'
  -   ],
  -   [
  -     '2 closed tickets have no work time: no land, or a migrated job or another part unknown'
  -   ]
    ]
```

The list read the worktree, which holds no job record and no closed ticket. So it listed none, had no count line,
and still exited 0: the list said "none" over records it did not read (review note 1). At `HEAD` the test fails too,
since `ticket new --estimate` prints the path alone there. After the fix the same command exits 0 (1 test, 1 pass).

### Deviations from the ticket

1. **The list reads `LIMEN_CONTEXT_ROOT` first, then `limenRoot(cwd)`, not `limenRoot(cwd)` alone.**
   - Decision 5 (a) names `limenRoot(cwd)` and calls its root "the `LIMEN_CONTEXT_ROOT` of a job's worktree".
     `limenRoot` reads `LIMEN_CONTEXT_ROOT` only when `LIMEN_GROUP_ID` is set (`src/project/git.ts:72-92`).
     Otherwise it returns `workspaceRoot(cwd) ?? repoRoot(cwd)`, which in a job's worktree is the worktree.
   - Proof: `LIMEN_CONTEXT_ROOT=/nonexistent-project node --input-type=module -e '…'` run in the repository prints
     the repository's own root for `limenRoot(process.cwd())`, and `/nonexistent-project` for `projectRootAt`.
   - With `limenRoot(cwd)` alone, the decision's own test (`LIMEN_CONTEXT_ROOT` naming the project, no group) would
     still fail after the fix, and the list would still read the worktree, which the decision forbids ("never from the
     worktree's `repoRoot(cwd)`").
   - The fix uses the expression `checkBranchTickets` already uses for its `plant` (`src/spec/ticket-check.ts:228`).
     It reads where the numbering's `plant` reads. Outside a job it gives the root of `limenRoot(cwd)`, so it meets
     the decision's root and its test.

### Open points

1. **`limen forecast` and `limen stats` read through `limenRoot(cwd)` alone** (`src/job/forecasting.ts:92`,
   `src/job/statistics.ts:287`). So in a job's worktree outside a group they read the worktree. The worktree is a
   folder beside the project (`src/job/spawning.ts:913`), and git does not track `.limen/`, so it holds no job record.
   This is the gap of review note 1. Decision 5 (a) assumed that they already read the project there. Changing their
   root is outside this round, whose fixes Decision 5 lists, and `limen stats` is out of the ticket's scope.
2. **A job's project root is spelled three ways** (`review.md` → Round 2, notes 1 and 2; D-092, the rounds' fixes
   done and no ticket rewrites the root): `transport("LIMEN_CONTEXT_ROOT") ?? limenRoot(cwd)` in `newTicket` and in
   `checkBranchTickets`, `?? root` in `writeNewTicket`'s `plant`, and `||` in `projectRootAt`
   (`src/project/git.ts`); the `??` forms take an empty `LIMEN_CONTEXT_ROOT` as a root and skip `limenRoot`'s check
   of a group's context. One function of a job's project root (T-25 (1)) would end both, with Open point 1.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-219.fails
test/cli/ticket.test.ts test/cli/forecast.test.ts test/job/statistics.test.ts test/job/forecasting.test.ts
test/limit-registry.test.ts test/spec/front-matter.test.ts` (2026-12-15) → exit 0: "… fail at HEAD (exit 1)"; at
`022cb6c5` 209 tests, 181 pass, 28 fail. Its gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-219.gate` → exit 0 (4254/4254, tools 872/872). Round 2's run of the main session, the
same command → exit 0, 210 tests, 181 pass, 29 fail, the new test of Decision 5 (a) among them; its gate → exit 0
(4255/4255, tools 872/872). Review: round 1 PASS with six notes, round 2 PASS with two notes (`review.md`).

## Measurement

unmeasured (`plan.md` → `## Measurement`: M-06): the list and the estimates' error on a real project's history,
whose work times are M-06's parts `runs`, `review` and `checks`.
