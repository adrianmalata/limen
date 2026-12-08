<!-- PL: Ticket R-138 (D-193; notatki R-076 OP 1, 3, 5 według D-092): `limen stats` liczy zdarzenia, ale nie pokazuje
wzorców, które się powtarzają, więc nauka z przebiegów zależy od ręcznego czytania. Zmiana: `limen stats --signals`,
widok tylko do odczytu liczony kodem bez modelu: rodzaj awarii na trasie, tickety na limicie rund, sterowania jobów
według pochodzenia, pytania do właściciela według przyczyny i koszt na zamknięty ticket w tygodniach, każdy pokazany
dopiero od 3 zdarzeń; do tego trzy poprawki liczenia pytań z R-076. Stan: ready, tryb delegated. -->

# R-138 `limen stats --signals`: recurring patterns from the records

## Problem

D-193, quoted from `plan.md`: "a new ticket R-138 (M, `delegated`, `night`, stage 7) "`limen stats --signals`:
recurring patterns from the records", after R-069 and R-076, whose data it reads: a read-only view, computed by code
with no model, of recurring patterns over the records, each with a minimum count of events below which it is not
shown: one failure kind at least N times on one route; review rounds above a threshold (R-069); steers per job by
origin (R-053's envelope); owner touchpoints by cause (R-076); the trend of the API-equivalent cost per landed ticket
(R-129). It is step 1 of a learning loop; steps 2–4 … are outside the rebuild".

R-076's `outcome.md` → Open points 1, 3 and 5, given to this ticket under D-092 (R-076 `review.md`, round 1, notes 3,
4 and 6), since it reads the same counts next:
1. "**"Open" and an abandoned job.** … an unanswered question of an abandoned job counts as `open` here, where `limen
   status` (`isOpen`) lists it as closed; its land's owner wait is then unknown. An end at the job's `abandoned.at`
   would give it a time".
3. "**A damaged question file** ends `limen stats` with `BAD_DATA` (through `projectQuestions`, as `limen status`),
   where a damaged record is counted on `Not read`."
5. "**A question after its ticket's last land** …: a coordinator's question asked after the ticket's last land goes to
   that land, so its time enters a lead time that had ended."

Facts at the commit of R-073 (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. `limen stats` (`src/commands/stats.ts` → `projectStatistics`, `src/job/statistics.ts`) reads every job folder of
   `.limen/jobs/` and of the job archive (`readProjectJobs`), the questions through `projectQuestions` with a reader
   over the same records (`readerOf`), and prints the route table, the lands, the questions (`touchpointLines`, with
   `causeOf` and `questionStanding`), the criteria runs, the coordinator's sessions, `Failed by kind` (`failedLine`) and
   `Not read` (`notReadLine`). Its registry entry (`src/registry.ts`, `name: "stats"`) has one flag, `--sessions`.
2. A failed record holds `failure.kind` (`FAILURE_KINDS`) and its `route` (`routeText`).
3. A ticket's rounds: `recordRounds` and `ticketJobRecords` (`src/job/rounds.ts`, R-069); the limit is
   `maxReviewRounds` of `limits.json` (`src/project/limits.ts`) raised by each escalation resolved by `round`
   (`roundLimit`, R-178 Decision (3)).
4. A job's delivered steers are the folders `<job folder>/steer/delivered/<NNNN>/` (corrected 2026-12-08, Decisions
   (7)): `hook/steering.ts` → `settle` writes a claim folder with `owner`, `accepted` and `text`, where `text` is
   `${ORIGIN_PREFIX[from]} ${text}`, renames it into `delivered/` and deletes the inbox envelope; so the origin survives
   only as the prefix of `text`, `ORIGIN_PREFIX` mapping `coordinator` to "Coordinator correction:" and `limen-deadline`
   to "Limen notice:" (`hook/steering.ts`); an archived job's folder keeps them.
5. A job's API-equivalent cost is `costOfEntries` over its transcripts at the price file's rates (R-129), summed per
   land in `landLines`; a land's ticket is `landTicket`.
6. `questionLand` (`src/job/statistics.ts`) gives a question the asker's own land, else its ticket's first land at or
   after `asked`, else its ticket's last land (`?? ofTicket.at(-1)`), the cause of open point 5.
7. `questionStanding` has four standings (`from sources`, `by the owner`, `resolved`, `open`); a job's `abandoned`
   marker holds `at` (`Abandoned`, `src/job/record.ts`); `isOpen` (`src/owner/questions.ts`) takes a question of an
   abandoned job for closed.
8. `projectQuestions` throws `BAD_DATA` on a question file that does not parse, which `limen status` relies on.

Rules: D-193, T-19 (a flag of an existing command), T-04 (a read), T-25 (one reader per fact), T-10 (100 characters),
T-01 (nothing left out silently), T-40.

## Change

1. Tests first, failing at the commit of R-073:
   - `test/cli/stats.test.ts`: `limen stats --signals` on a test project prints the heading and each signal that
     reaches its minimum, and leaves out each that does not (one test per signal, with 2 and with 3 events); with none,
     the one line `Signals: none at 3 or more events`; it writes nothing (the snapshot is identical); a damaged steer
     entry or question file is counted on `Not read`, never ends the command.
   - `test/job/statistics.test.ts`: an unanswered question of an abandoned job stands `abandoned` and its owner wait
     ends at `abandoned.at` (open point 1); a question asked after its ticket's last land goes to no land (open point
     5); a damaged question file is counted on `Not read` and the rest of the report prints (open point 3).
2. `src/job/signals.ts` (new): the signals over the records `projectStatistics` reads (one read, T-25), each a line of at
   most 100 characters, shown only at `SIGNAL_MIN` = 3 events or more:
   - `failed <kind> on <route>: <n> jobs, newest <id>`, per kind and route;
   - `tickets at their round limit: <n> (FNNN, …)`, the tickets whose rounds (`recordRounds`) reached their limit
     (`roundLimit`);
   - `steered by <origin>: <n> jobs, <m> steers, most <k> in <id>`, per origin, counting the delivered entries;
   - `questions from <cause>: <n>, <x> per landed ticket`, per cause of `causeOf`;
   - `cost per landed ticket by week: <YYYY-Www> <cost> (<n>) · …`, the last 8 ISO weeks with at least 3 landed
     tickets each, shown when two such weeks exist, each cost as `costText` gives it.
3. `src/job/statistics.ts`: the three counting fixes (open points 1, 3, 5): a standing `abandoned` in
   `QUESTION_STANDINGS` with its column, its owner wait ended at `abandoned.at`; `questionLand` drops the fallback to the
   ticket's last land; a question file that does not parse is counted on `Not read` through a read of
   `projectQuestions` that collects such files (an option of the one reader, so `limen status` keeps its refusal).
4. `src/commands/stats.ts` and `src/registry.ts`: the flag `--signals` ("print only the recurring patterns, each from 3
   events"), with `--sessions` allowed beside it; the help's summary stays within 100 characters.
5. `docs/commands.md` (`limen stats`).

## Out of scope

- Steps 2–4 of the learning loop (a model's retro, the owner's decision on a proposal, the metric's check): outside the
  rebuild (D-193, D-111).
- R-076's open points 2, 4 and 6: as R-076's `outcome.md` leaves them.

## Acceptance

- AC-1: `node --test test/cli/stats.test.ts` → exit 0.
- AC-2: `node --test test/job/statistics.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-138.fails
  test/cli/stats.test.ts test/job/statistics.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-138.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/job/signals.ts src/job/statistics.ts src/commands/stats.ts
  src/registry.ts test/cli/stats.test.ts test/job/statistics.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs`
  → exit 0.
- AC-6 (judgment): each signal is computed by code from the records, with no model, and is shown only from its minimum
  count; the counting fixes match R-076's open points 1, 3 and 5.

## Migration

None: a read of existing records and files.

## Risk

- Reading every job's `steer/delivered/` adds one directory read per job to `limen stats --signals`; the plain `limen
  stats` does not read it.

## Rollback

`git revert $(git log --format=%H --grep='^R-138:' adrian-rebuild)`; nothing on disk changes.

## Decisions

- 2026-12-08 (settled by `limen-rebuild-94` under D-183 and D-186 while writing this ticket from D-193 and R-076's open
  points, Adrian's to overturn): (1) one minimum for every signal, `SIGNAL_MIN` = 3 events (D-193 asks for a minimum per
  signal and sets no value; one constant until a signal shows it needs another, YAGNI); (2) "review rounds above a
  threshold" is a ticket's rounds at its limit, the point where R-178's escalation starts, so the signal counts what
  already costs the owner a question; (3) the cost trend is by ISO week, the last 8, each week from 3 landed tickets,
  shown from two such weeks, since a month gives too few points in a project's first months; (4) an unanswered question
  of an abandoned job stands `abandoned`, a fifth column, its owner wait ended at the job's `abandoned.at`, so the table
  agrees with `isOpen` and the wait has an end (open point 1); (5) a question asked after its ticket's last land goes
  to no land (open point 5); (6) a damaged question file is counted on `Not read` by an option of `projectQuestions`,
  while `limen status` keeps its refusal (open point 3).
- 2026-12-08 (settled by `limen-rebuild-94` under D-183 on the implementer's `BLOCKED`, before any edit: fact 4 named
  an envelope file that delivery does not keep; a technical choice, Adrian's to overturn): (7) the steer signal takes a
  delivered steer's origin from the prefix of its `delivered/<NNNN>/text`, matched against `ORIGIN_PREFIX`, which moves
  from `hook/steering.ts` to `src/job/steer-inbox.ts` so the writer and the reader share one map (T-25 (1)); a
  delivered entry with no readable `text` or with neither prefix counts on `Not read`. Rejected: an envelope file kept
  in the claim folder (it changes a job's delivery, A-028 and R-053, inside a read-only ticket, and every steer delivered
  before it would land on `Not read`); the signal cut (D-193 names it). (8) The implementer's other plans are accepted as
  technical choices: `--sessions` beside `--signals` adds the coordinator's two lines and their `Not read` items after
  the signals; `src/owner/questions.ts` (the option that collects damaged question files), `src/job/rounds.ts`
  (`roundLimit` takes the questions already read), `src/job/steer-inbox.ts` (the reader of delivered steers, since the
  structure scan forbids `readdir` in `src/job/statistics.ts`) and `docs/jobs.md` (the two clauses fixes 1 and 5 make
  false) change too; `src/job/statistics.ts` exports the one read and its helpers, `src/job/signals.ts` exports
  `projectSignals`, and `src/commands/stats.ts` picks the view; the `--signals` `Not read` line keeps only the items
  that limit what the read saw; "per landed ticket" is M-08's `perTicketLines` definition; the steer signal's minimum
  counts steers; a land with no ticket is left out of the cost signal; signal lines are indented two spaces under the
  heading and wrap within 100 characters.
