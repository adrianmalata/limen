<!-- PL: Wynik R-146 (14.12): nowa komenda `limen forecast` (moduł
`src/job/forecasting.ts`, Decyzja 3) liczy kodem prognozę jednego ticketu (percentyle 50/85/95 czasów realizacji
historii i osobno czekania na właściciela), serii, kamienia milowego i projektu (Monte Carlo dni historii, 10 000 prób,
generator mulberry32 ze stałym ziarnem) oraz błąd estymat. Runda 2 robi Decyzje 4–6: prognoza nazywa w `Not read:` to,
czego odczyt nie przeczytał (`readParts`), dzienna przepustowość liczy tickety w dniu ich ostatniego landu, a test 10 000
prób jest rozbity na trzy. Nowe testy padały przed zmianą; po zmianie AC-1–AC-4 przechodzą, bramka sesji głównej
4230/4230, recenzja FAIL w rundzie 1, PASS w rundzie 2. Stan: zamknięty. -->

# R-146 outcome

## What was done

1. **Tests first** (Change 1), both written and run before any code changed (see Failing before the change).
   - `test/cli/forecast.test.ts` (new), on one shared plant:
     - the history: seven lands of tickets F002–F008 with lead times of 2, 6, 12, 3, 8, 28 and 24.5 hours, on the
       UTC days 2026-11-02 (two lands), 11-04, 11-05 (three) and 11-07;
     - F007's job is a migrated record, so its wait for the owner is unknown;
     - three owner requests kept F003's land waiting 1 h, F006's 2 h and F008's 30 min;
     - done tickets with the estimates 2h, 4h, 1d, none, 4h, 1d and 1d;
     - beside the history: a land by `limen ticket done` and a land of no ticket;
     - open tickets: F001 (active), and F010, F011 and F012 (planned, milestone `docs/plan.md#m2`).
   - Golden tests: `limen forecast: …` for the project, one ticket, two tickets and `--milestone`. Each runs the
     command twice and asserts the same text both times. The simulation's expected percentiles come from a separate
     scratch script that implements the specified algorithm (mulberry32 with seed 204, nearest rank) without the
     module.
   - Refusal tests: `NO_TICKET` and `TICKET_CLOSED` (the `TICKET_FOUND` refusals), `FORECAST_NO_MILESTONE`,
     `FORECAST_TICKETS_AND_MILESTONE` and `FORECAST_NO_HISTORY`. Each takes the shared snapshot before and after.
     The `FORECAST_NO_HISTORY` test also forecasts once a fifth land is added: the limit's boundary.
   - A T-10 width test: a long milestone's heading wraps at a word (Deviation 3).
   - A test of what the read could not read (Decision 4, round 2): see item 7.
   - `test/job/forecasting.test.ts` (new): unit tests on fixed inputs:
     - the nearest-rank percentiles;
     - the history's UTC days, a day with none counting 0;
     - a ticket landed several times counts once, on the day of its last land (Decision 5, round 2);
     - a trial's draws from a given sequence;
     - 0 tickets take 0 days;
     - three tests of the simulation (Decision 6, round 2): it runs 10,000 trials; the same history gives the same
       days; and the percentiles of a fixed history are 4, 6 and 7 days for four tickets;
     - the seeded generator;
     - a history whose days landed no ticket refuses to loop;
     - the owner's share;
     - the estimates' error, including a ticket of two lands.
2. **`src/job/forecasting.ts`** (new, Change 2, Decision 3).
   - History: the lands of `readStatistics` that name a ticket (`landTicket`) and have a lead time `total`
     (`leadTimeOf`).
   - One ticket number: the 50th, 85th and 95th nearest-rank percentiles of the history's lead times, and on the next
     line those of their known owner waits (M-06).
   - Two or more numbers, `--milestone`, or no argument: `simulatedDays` runs `forecast-trials` trials. Each trial
     draws a day from `dailyTickets` with `seeded(204)` until the tickets it drew reach those to land. A day of
     `dailyTickets` is a UTC day from the history's first land to its last; it counts the tickets whose last land it
     holds, 0 for a day with none (Decision 5). The output gives the same percentiles of the days, and apart the
     owner's share: the known owner waits over those lands' lead times.
   - Estimates: `estimateError` gives the count and the median of lead time over estimate.
     - `h` is one hour and `d` is 24 hours.
     - A ticket's lead time runs from the earliest start of its lands' jobs to its last land.
     - The line says "a day counts 24 hours of elapsed time".
   - Output: hours and days, no future date, and no clock is read. The forms are `limen stats`' (`durationText`,
     `counted`, `wrappedItems`, `tenthsText`, a `Not read:` line, `readParts`).
   - The whole text goes through `wrappedView` (`src/word-cut.ts`), so every line is at most 100 characters (T-10).
   - Refusals:
     - `FORECAST_TICKETS_AND_MILESTONE`, exit 2, next `limen forecast --help`;
     - the `TICKET_FOUND` refusals, through `openTicketFolder`;
     - `FORECAST_NO_MILESTONE`, exit 1, next `limen board`;
     - `FORECAST_NO_HISTORY`, exit 1, naming the count and the minimum, next null.
   - No model takes part, and the generator's seed is a constant in code (AC-5).
3. **`src/commands/forecast.ts`** (new) and **`src/registry.ts`** (Change 3).
   - `limen forecast [<FNNN> …] [--milestone <path#anchor>]` is a `read` command of object `project`. The tickets
     positional is optional and repeated.
   - Its refusals: `IN_PROJECT`, `TICKET_FOUND` and the three `FORECAST_*` codes.
4. **`src/limit-registry.ts`** (Change 4).
   - `forecast-lands`: 5 landings at `HISTORY_MIN`, proved by the `FORECAST_NO_HISTORY` CLI test.
   - `forecast-trials`: 10,000 trials at `TRIALS`, a new unit `trials`, proved by the unit test "the simulation runs
     10,000 trials when its caller gives no number". Round 2 shortened the entry's title to "the simulation runs
     10,000 trials" (Decision 6).
5. **`src/job/statistics.ts`** (Change 5).
   - `queueTime` calls `timeWaited` and keeps its `elapsed` and its 0 for a job that never queued. `limen stats`' tests
     pass unchanged.
   - `median`, `durationText`, `dayOf` and, in round 2, `readParts` are exported, not copied (T-25 (2), Decisions 3
     and 4). The doc comments of `readStatistics` and `readParts` name the forecast as a reader.
6. **Generated sections and test lists** (Decision 3).
   - The registry section of `docs/commands.md` and the limits table of `docs/setup.md` were regenerated with
     `docsSections()` and `limitTable()` (generated lines only). Round 2 changes no generated line: the limit's test
     title is not in the table.
   - `COMMAND_LINES` in `test/help.test.ts` gains the two help lines.
   - `READ_REFUSALS` in `test/registry.test.ts` gains `forecast` → `FORECAST_NO_HISTORY`, because the T-04 read
     project landed nothing.
   - `READ_WAITS` in `test/structure.test.ts` gains `src/spec/ticket-moves.ts` (Deviation 1).
7. **Round 2: Decisions 4–6** (review round 1, findings 1, 2 and 4).
   - Decision 4 (finding 1, T-01): `projectForecast` keeps `readStatistics`' `skipped`. `notReadLines` puts
     `readParts(skipped)` first on the `Not read:` line, then the lands it left out. The new CLI test "limen forecast
     names on Not read a record and a question file that do not parse, beside the lands it left out" asserts the whole
     line:
     ```
     Not read: 1 record that does not parse (limen status --all)
       1 question file that does not parse (.limen/questions/Q-001.json) · the lead time of 1 land
       1 land of no ticket
     ```
     The forecast passes `readParts` a `skipped` with no transcript lines. Decision 4 lists four parts: records that
     do not parse, folders with no record, folders of an older Limen, and question files that do not parse. A
     transcript's lines give only a job's cost, and `leadTimeOf` reads only records and questions, so a transcript line
     that does not parse hides nothing from a forecast. The steers are not read (`"skip"`), so their part is empty
     already.
   - Decision 5 (finding 2): `dailyLands` becomes `dailyTickets` (T-18: the function now counts tickets). Each ticket
     counts once, on the UTC day of its last land. The span stays every day from the history's first land to its last
     (Change 2), so a day that holds only an earlier land of a ticket counts 0. The new unit test "a ticket landed
     several times counts once in the history's days, on the UTC day of its last land" asserts `[0, 1, 1]` for F001 on
     11-02 and 11-04 and F002 on 11-03. The `RangeError` text, the doc comments, the module header and the trial test's
     name now speak of tickets. The golden tests do not change, because each ticket of their history lands once.
   - Decision 6 (finding 4, T-29 (3)): the unit test of the 10,000 trials is now three tests, each with one assertion:
     "the simulation runs 10,000 trials when its caller gives no number" (the T-10 limit test, with the `forecast-trials`
     comment above it); "the simulation of one history by the seeded generator gives the same days on each run"; and
     "the simulation of days of 2, 0, 1, 3, 0 and 1 tickets gives four tickets 4, 6 and 7 days at the percentiles".

## Proof

Run from the repository root on the working tree, `HEAD` `69fe6bc3`, after round 2. Per D-161 (a), the main session
runs the full gate.

| Command | Exit | Result |
| --- | --- | --- |
| `node --test test/cli/forecast.test.ts test/job/forecasting.test.ts` (AC-1) | 0 | 25 tests, 25 pass |
| `node --test test/cli/stats.test.ts test/registry.test.ts test/limit-registry.test.ts test/structure.test.ts` (AC-2) | 0 | 183 tests, 183 pass |
| `npx tsc --noEmit` (AC-3) | 0 | no output |
| `npx biome check --error-on-warnings src/job/forecasting.ts src/commands/forecast.ts src/registry.ts src/limit-registry.ts src/job/statistics.ts test/cli/forecast.test.ts test/job/forecasting.test.ts` (AC-4) | 0 | 7 files, no fixes |
| `npx biome check --error-on-warnings test/help.test.ts test/registry.test.ts test/structure.test.ts` | 0 | 3 files, no fixes |
| `node --test test/help.test.ts test/job/statistics.test.ts test/job/signals.test.ts` (the help and the other readers of `statistics.ts`) | 0 | 43 tests, 43 pass |
| `node --test test/references.test.ts test/boundary.test.ts` (the comment-reference and boundary scans over the changed comments) | 0 | 46 tests, 46 pass |
| `node adrian-rebuild/tools/check.mjs` | 0 | `0 errors` |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 46 files, no fixes |

Round 1's `fails-before.mjs` row (11 tests, 0 pass, 11 fail at `HEAD`) is in Fails before.

AC-5 (judgment):
- The forecast is the code of `src/job/forecasting.ts` over the records and the ticket folders. It starts no
  process and calls no model.
- `SEED` is a constant, and the default generator of `simulatedDays` is made anew for each forecast. Each golden test
  runs the command twice and asserts the same text, and one unit test asserts equal days from two runs.

## Failing before the change

Round 1: the two test files were written first and run on the unchanged tree:

```
node --test test/cli/forecast.test.ts test/job/forecasting.test.ts
exit 1 · tests 10 · pass 0 · fail 10
✖ limen forecast: the project's planned and active tickets, by the seeded simulation of the history's days
✖ limen forecast: one ticket, by the percentiles of the history's lead times and apart their owner wait
✖ limen forecast: two tickets as a series, in the order of their numbers, by the seeded simulation
✖ limen forecast: --milestone, the planned and active tickets whose milestone is that value, by the seeded simulation
✖ NO_TICKET: limen forecast of a number with no ticket folder exits 1, names the number and writes nothing
✖ TICKET_CLOSED: limen forecast of a done ticket exits 1, names its folder and writes nothing
✖ FORECAST_NO_MILESTONE: limen forecast of a milestone only a done ticket names exits 1 with limen board in next
✖ FORECAST_TICKETS_AND_MILESTONE: limen forecast with a ticket number and --milestone exits 2 and names its help
✖ FORECAST_NO_HISTORY: limen forecast refuses 4 lands with a ticket and a lead time, fewer than 5, and forecasts from the fifth
  each: {"class":"usage","code":"UNKNOWN_COMMAND","next":"limen --help"} · actual: 2, expected: 0 (or 1)
✖ test/job/forecasting.test.ts
  Error [ERR_MODULE_NOT_FOUND]: Cannot find module '…/src/job/forecasting.ts' imported from …/test/job/forecasting.test.ts
```

The width test (Deviation 3) was written after the module and run before its fix:

```
node --test --test-name-pattern='^T-10: limen forecast' test/cli/forecast.test.ts
exit 1 · tests 1 · pass 0 · fail 1
✖ T-10: limen forecast wraps a heading wider than 100 characters at a word, as every generated view
  + 'Forecast for the 1 planned and active ticket of docs/milestones/2026-q1-the-synchronizer-of-every-project.md#m2-the-sync-engine: F010'
  - 'Forecast for the 1 planned and active ticket of',
  - '    docs/milestones/2026-q1-the-synchronizer-of-every-project.md#m2-the-sync-engine: F010'
```

The first run of AC-2 after the change failed once, on my change's own code (the read walk now reaches the new
handler):

```
✖ T-04: no read command's handler reaches a wait through its imports, but the named bounded readings and waits of change operations
  + unlisted: [ 'forecast: src/spec/ticket-moves.ts imports withLock from src/lock.ts' ]
```

Deviation 1 settles it.

Round 2: the tests of Decisions 4–6 were written first and run on the round-1 tree, before any code changed. The test
of Decision 5 called the round-1 name `dailyLands`, so it failed on the count and not on a missing export; the rename
to `dailyTickets` came with the change.

```
node --test test/cli/forecast.test.ts test/job/forecasting.test.ts
exit 1 · tests 25 · pass 23 · fail 2
✖ limen forecast names on Not read a record and a question file that do not parse, beside the lands it left out
  + actual - expected
    [
  +   'Not read: the lead time of 1 land · 1 land of no ticket',
  -   'Not read: 1 record that does not parse (limen status --all)',
  -   '  1 question file that does not parse (.limen/questions/Q-001.json) · the lead time of 1 land',
  -   '  1 land of no ticket',
      ''
    ]
✖ a ticket landed several times counts once in the history's days, on the UTC day of its last land
  actual: [ 1, 1, 1 ],
  expected: [ 0, 1, 1 ],
```

The three tests of Decision 6 passed in that run: they split a test that passed, and Decision 6 changes no code, so
no run of them can fail before it.

## Fails before

The main session's run, `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-146.fails
test/cli/forecast.test.ts test/job/forecasting.test.ts` (2026-12-14) → exit 0: "test/cli/forecast.test.ts,
test/job/forecasting.test.ts fail at HEAD (exit 1)". Its gate, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-146.gate` → exit 0 (4226/4226, tools 872/872). At `69fe6bc3`: 11 tests, 0 pass, 11
fail. The ten CLI tests get `UNKNOWN_COMMAND` (exit 2), and the unit file fails with `ERR_MODULE_NOT_FOUND`. Round 2's run of the main
session, the same command → exit 0, 12 tests, 0 pass, 12 fail; its gate → exit 0 (4230/4230, tools 872/872).

## Deviations from the ticket

1. **`READ_WAITS` of `test/structure.test.ts` gains `src/spec/ticket-moves.ts`.** Decision 3 does not list this entry.
   The review kept it (review round 1, finding 3: no change).
   - Why: reusing `openTicketFolder` (Decision 3) makes the forecast's handler reach that module. Its one wait is the
     ticket-number lock of `renumberOperation`'s commit (R-166).
   - `READ_WAITS` is the test's list for "a wait that only a change operation of the module runs, named with that
     operation", and its entry names that operation.
   - The forecast calls only `openTicketFolder`, which lists the lanes. The T-04 read test of `test/registry.test.ts`
     runs `limen forecast` on a read-only `.limen/`, where a lock would fail.
   - The other way, moving `openTicketFolder` out of `ticket-moves.ts`, would change `src/job/spawning.ts` and that
     module, outside the ticket's scope.
2. **The `FORECAST_NO_HISTORY` message names `limen stats`, with `next` null.** The ticket asks only that it name the
   count and the minimum. No command makes more lands, so per D-046 (1) `next` is null and the message says where the
   lands are shown.
3. **The output goes through `wrappedView`** (`src/word-cut.ts`), the one wrap of a generated view that `limen status`
   and `limen board` use (T-10, T-25 (1)).
   - A milestone value is the owner's text and can be long, and `wrappedItems` wraps only between items. Without this,
     a heading line could pass 100 characters.
   - Lines within 100 characters are unchanged, so the golden tests did not change.
   - The width test was added for it.

Round 2 adds no deviation. How it reads Decision 4's list (the four parts, not the transcripts' lines) is in What was
done, item 7.

Unmeasured:
- `unmeasured` (M-06): the forecast on a real project's history. Its inputs are M-06's lead time and owner wait,
  which `limen stats` reports at step 9.1. Whether the percentiles are useful for planning (Decision 2: "to be
  revisited when a project's forecast proves too wide or too slow") shows only on the seat's records.
- The run time of 10,000 trials on a real history is not measured here. On the test history, each golden test makes
  two CLI runs:
  - the simulated forecasts took 704–736 ms per test in round 2;
  - the one-ticket forecast, which runs no simulation, took 717 ms;
  - so 10,000 trials of up to four tickets add a few tens of milliseconds per run.

## Open points

1. `readStatistics` reads every job's transcripts and prices them, because it is `limen stats`' one read. The forecast
   uses only its lands. On a project with large transcripts that costs time. A records-only read would change
   `src/job/statistics.ts` beyond Change 5.
2. Settled in round 2 by Decision 4: the forecast's `Not read:` names what the read could not read (a record that
   does not parse, a folder with no record, a folder in `.limen/unmigrated/`, a question file that does not parse),
   then the lands it left out.
3. A ticket number given twice counts once. A series that names one ticket twice is one ticket, so it gets the
   lead-time percentiles.
4. Settled in round 2 by Decision 5: the throughput counts tickets, each on the day of its last land.
5. The `FORECAST_NO_HISTORY` refusal counts the lands of the history and does not name what the read could not read.
   Its message points at `limen stats`, whose `Not read:` names it. Decision 4 asks only for the forecast's output.
   Review round 2 note 1 (D-092: the rounds are spent and no ticket rewrites the forecast).
6. Review round 2 note 2: the forecast drops `readTickets`' diagnostics, so a ticket whose `milestone:` or `estimate:`
   does not parse leaves a `--milestone` forecast or the estimates' count without a trace, as `limen board` reads it
   (`src/spec/board.ts`); `limen ticket check` reports such a field (D-092).
