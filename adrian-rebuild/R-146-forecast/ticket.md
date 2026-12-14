<!-- PL: Ticket R-146 (etap 9, D-204 (2)): nowa komenda `limen forecast` liczy kodem, nigdy modelem, ile potrwa
ticket, seria ticketów, kamień milowy albo cały projekt: percentyle z historii projektu (czasy realizacji jego
wylądowanych ticketów i ich dzienna przepustowość, metodą Monte Carlo ze stałym ziarnem), czekanie na właściciela
osobno (M-06) i błąd estymat tam, gdzie tickety je mają. Do tego dwie notatki: przeliczenie estymat `h`/`d` i jedna
funkcja czasu w kolejce. Stan: napisany 14.12 przy `69fe6bc3`, do pracy delegowanej. -->

# R-146 `limen forecast`: a ticket, a series, a milestone or the project, by Monte Carlo of the project's own history
Vision: V-7

## Problem

- D-204, quoted from `plan.md`: "Limen plans forecasts of how long a ticket, a series, a milestone or a project takes,
  computed by code from its own history, never by a model, and starts collecting their data early. … (2) R-146
  (stage 9): `limen forecast` over a ticket, a series, a milestone or the project: a Monte Carlo of past throughput and
  lead times, with percentiles and the owner's waits apart (M-06), and the estimates' error where tickets have one."
- R-145 (done) gave each ticket an optional `estimate:` (`<n>h` or `<n>d`, "the expected time from the ticket's start
  to its land"; "a day is 24 hours of elapsed time", R-145 Change 2) fixed when it is made, and its life's days
  (`opened`, `started`, `landed`, `dropped`); M-06 (`plan.md` → `## Measurement`) is "Lead time per ticket, split into
  queue, job runs, checks, review and waiting for the owner", which `limen stats` reports per land.
- Notes of `## Tickets` that name R-146 (`plan.md` line 5718 at `69fe6bc3`): "a ticket's `estimate:` is kept as
  written (`ESTIMATE`, `src/spec/tickets.ts`, …: `<n>h` or `<n>d`), so `24h` and `1d` are two values to the rule
  that keeps the first one written (`keptEstimate`, `src/spec/ticket-check.ts`; D-204 (1)); R-146, which checks
  estimates against what happened, converts both forms to elapsed time itself and says what a day counts. `queueTime`
  (`src/job/statistics.ts`) computes `leftAt - since` itself, a third copy beside `timeWaited` (`src/job/record.ts`),
  which `limen show` and the wake call since R-190 (Decisions (6)); R-146, which reads the lead-time parts of `limen
  stats` (M-06, the queue among them; D-204 (2)), makes `queueTime` call `timeWaited`, keeping its `elapsed` and its 0
  for a job that never queued, with no change to `limen stats`' output."
- T-28 and D-076: every registry command has a success test named `limen <command words>: …`, for a `read` command
  its golden test of the whole output; T-02: exit codes are failure classes and a refusal names its code.

Facts at `69fe6bc3`:
1. `src/job/statistics.ts`: `landsOf(records, questions)` gives the project's lands; `landTicket(land)` a land's ticket
   number; `leadTimeOf(land)` its lead time and parts in milliseconds (`total`, `queue`, `runs`, `review`, `checks`,
   `owner`), each undefined where the records cannot give it, and the whole undefined for a land by `limen ticket done`
   (a day-only time); `readStatistics` reads the records and questions `limen stats` uses. `queueTime` (line 569)
   computes `leftAt - since` itself.
2. `src/spec/tickets.ts`: `readTickets(root)` reads every lane (`planned`, `active`, `done`, `dropped`); a
   `TicketRecord` holds `estimate` as written, `milestone` (`docs/<path>.md#<anchor>`, as written), `opened`, `landed`
   and `dropped`.
3. `src/registry.ts`: `stats` is a `read` command of object `project` (line 953); ticket arguments use `ONE_TICKET` and
   `ids: ["ticket"]` with the `TICKET_FOUND` refusals (`ticket start`, line 1085).
4. `src/limit-registry.ts` holds every limit with the test that proves it (T-10); no clock knob exists for tests.

## Change

1. Tests first, failing at `69fe6bc3`: `test/cli/forecast.test.ts` (new), on a plant whose records hold a history of
   lands with lead times, owner waits and tickets with and without estimates:
   - `limen forecast: …` golden tests of the whole output for the project (no argument), one ticket, two tickets, and
     `--milestone`, each run twice with the same output (the simulation is seeded);
   - the refusals: fewer lands with a lead time than the limit's minimum (`FORECAST_NO_HISTORY`, exit 1, naming the
     count and the minimum); a ticket number that is neither planned nor active (the `TICKET_FOUND` refusals); a
     milestone no planned or active ticket names (exit 1); ticket numbers and `--milestone` together (exit 2);
   - unit tests in `test/job/forecasting.test.ts` (new) of the percentiles, the throughput simulation and the estimates'
     error, each with fixed inputs.
2. `src/job/forecasting.ts` (new), the forecast, by code alone (D-204):
   - History: the project's lands that name a ticket and have a lead time `total`.
   - One ticket: the 50th, 85th and 95th percentiles of the history's lead times, and apart the same percentiles of
     their owner part (M-06).
   - Several tickets (a series, a milestone, the project's planned and active tickets): a Monte Carlo of throughput.
     Each trial draws a day's number of lands from the history's days (every day from its first land to its last, a
     day with none counting as 0) until the tickets are landed; the 50th, 85th and 95th percentiles of the days it
     took, over the limit's number of trials, with a pseudo-random generator of a fixed seed, so the same history
     gives the same forecast. Apart: the share of the history's lead time spent waiting for the owner.
   - Estimates: over the history's tickets with an estimate, their count and the median of lead time over estimate,
     with `h` as one hour and `d` as 24 hours of elapsed time, as R-145 defines them; the output says what a day counts.
   - The output is days and hours from the run, not dates, so it needs no clock; its lines follow `limen stats`' forms.
3. `src/commands/forecast.ts` (new) and `src/registry.ts`: `limen forecast [<ticket>…] [--milestone <section>]`, a
   `read` command of object `project`; no argument is the project; its refusals as in 1.
4. `src/limit-registry.ts`: the minimum number of lands with a lead time (5) and the number of trials (10 000), each
   with its test (T-10).
5. `src/job/statistics.ts`: `queueTime` calls `timeWaited`, keeping its `elapsed` and its 0 for a job that never
   queued; `limen stats`' output is unchanged (its tests pass as they are).

## Out of scope

- An estimate of work time with a basis (R-219) and any learning from the estimates' error (D-267 (2)).
- Forecasts for workspace projects' several repositories beyond what `landsOf` reads today.
- The docs of the command (R-081 writes the docs from the code).

## Acceptance

- AC-1: `node --test test/cli/forecast.test.ts test/job/forecasting.test.ts` → exit 0.
- AC-2: `node --test test/cli/stats.test.ts test/registry.test.ts test/limit-registry.test.ts test/structure.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src/job/forecasting.ts src/commands/forecast.ts src/registry.ts src/limit-registry.ts src/job/statistics.ts test/cli/forecast.test.ts test/job/forecasting.test.ts` → exit 0.
- AC-5 (judgment): no model takes part in a forecast, and the same history gives the same output (D-204).

## Migration

None: the command reads the records and tickets as they are.

## Risk

- A short history gives wide percentiles; the minimum refuses a forecast from too few lands, and the output names how
  many lands it read.

## Rollback

`git revert $(git log --format=%H --grep='^R-146:' adrian-rebuild)`.

## Decisions

1. 2026-12-14 (settled by `limen-rebuild-116` under D-183): a series is the tickets named on the command line; a
   milestone the planned and active tickets whose `milestone:` is the given value; the project its planned and active
   tickets. The output gives days and hours from the run rather than dates, so a golden test needs no clock knob
   (T-03 keeps settings in owner files); the generator's seed is fixed in code, so a forecast is reproducible (z. 41).
2. 2026-12-14 (settled under D-183): the minimum history and the number of trials are limits of
   `src/limit-registry.ts`, as every numeric limit is (T-10); their values (5 lands, 10 000 trials) are the session's,
   to be revisited when a project's forecast proves too wide or too slow.
3. 2026-12-14 (the implementer's `BLOCKED`, settled by `limen-rebuild-116` under D-183, option (a)): the forecast's
   module is `src/job/forecasting.ts` and its unit tests `test/job/forecasting.test.ts`, since `test/structure.test.ts`
   refuses two TypeScript files of one basename and `src/commands/forecast.ts` and `test/cli/forecast.test.ts` keep the
   command's name (T-29 (1)); the repository pairs names so (`stats` and `statistics`, `land` and `landing`, `spawn`
   and `spawning`). Rejected: (b) the forecast in `src/job/statistics.ts`, which grows a module of 1114 lines by a
   second responsibility. The implementer's other points stand as it proposed: the registry sections of
   `docs/commands.md` and the limits table of `docs/setup.md` regenerated, as R-138 and R-145 did (the generated
   sections only; the prose is R-081's); the help's `COMMAND_LINES` and `READ_REFUSALS` (`FORECAST_NO_HISTORY`) gain
   the command; the snapshot around a refusal that T-38's scan asks for; one ticket number gives the lead-time
   percentiles, two or more, `--milestone` or no argument the Monte Carlo, and a project with no open ticket 0 days;
   nearest-rank percentiles; a land's day is its UTC day; a ticket's lead time for its estimate runs from the earliest
   start of its lands' jobs to its last land; the owner share is the sum of the known owner parts over the sum of
   their totals; the codes `FORECAST_NO_MILESTONE` (exit 1, `next` `limen board`) and `FORECAST_TICKETS_AND_MILESTONE`
   (exit 2); the limits `forecast-lands` (5) and `forecast-trials` (10 000, a new unit `trials`); a mulberry32
   generator with a seed fixed in code; `median` and the duration text exported from `src/job/statistics.ts`, not
   copied (T-25 (2)).
4. 2026-12-14 (review round 1, finding 1, blocking; T-01): the forecast names what it could not read, as `limen stats`
   does: it keeps `readStatistics`' `skipped` (records that do not parse, folders with no record, folders of an older
   Limen, question files that do not parse) and prints it through the same text of `src/job/statistics.ts`
   (`readParts`, exported, not copied: T-25 (2)), beside the lands it left out. A test reads a history with a damaged
   record and a question file that does not parse and asserts that the output names both.
5. 2026-12-14 (review round 1, finding 2): the history's daily throughput counts tickets, each on the day of its last
   land, so a ticket landed several times (`limen land --keep-open`) counts once, as the target counts tickets. A test
   with such a ticket asserts the days it counts.
6. 2026-12-14 (review round 1, finding 4; T-29 (3)): the unit test of the trials becomes three: the number of trials is
   the limit's (T-10); the same history gives the same days; and the percentiles of a fixed history.
