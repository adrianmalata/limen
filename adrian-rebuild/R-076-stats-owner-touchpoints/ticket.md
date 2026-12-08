<!-- PL: Ticket R-076 (T-40, T-05 (6), M-06, M-08; D-241, D-242 (5)): `limen stats` nie liczy pytań do właściciela ani
czasu czekania na niego, choć od R-068, R-178 i R-180 rekordy to trzymają. Zmiana: sekcja pytań w `limen stats` (rodzaj,
przyczyna, odpowiedź ze źródeł / od właściciela / rozstrzygnięta / otwarta, mediana czasu do odpowiedzi), dwie brakujące
części czasu realizacji (sprawdzenia i czekanie na właściciela), linia przebiegów kryteriów, oraz cztery notatki
(`UserMessage` w komentarzu, zmiana nazwy jednego `coordinatorLines`, limit czasu poza tabelą tras). Stan: zrobiony w
nocy 7/8.12 (delegated); Decisions (1)–(4) to ustawienia nocne do potwierdzenia rano. -->

# R-076 Owner touchpoints and questions in `limen stats`

## Problem

T-40, quoted from `taste.md`: "Check: a test that `limen stats` reports owner touchpoints per ticket by kind; a metric
for `plan.md` → Measurement". T-05 (6): "`limen stats` reports questions per ticket, answered from sources vs escalated,
and the time to an answer, with decisions and requests counted apart (z. 37)." `plan.md` → Measurement: M-06 "Lead time
per ticket, split into queue, job runs, checks, review and waiting for the owner" (R-024, R-076); M-08 "Owner
touchpoints per landed ticket, by kind and cause (T-40)".

D-241, quoted from `plan.md`: "R-076 depends on R-178 and R-180 and is M. T-40 counts owner touchpoints by kind
(decision, request, escalation) and T-05 (6) questions answered from sources apart from those the owner answered, with
the time to an answer; … Its scope also holds the four notes of `## Tickets` (R-072 note 5, R-098 OP 6, R-159 point
34, R-152 OP 6) and M-06's two missing lead-time parts (checks, waiting for the owner), past an S."

D-242 (5), quoted from `plan.md`: "R-076: `limen-rebuild-90`'s readings: an owner touchpoint is a question to the owner,
counted per ticket by kind (`decision`, `request`, `escalation`) and by cause, which is its asker (a job's role, or
`coordinator`) and for an `escalation` the round limit; a question is answered from sources (`limen answer`), by the
owner (`decide --answers`, R-180's shape) or open; the time to an answer is the answer's `at` less `asked`; a
coordinator's question belongs to the ticket `ask --ticket` names (R-145)."

The four notes of `## Tickets`, quoted from `plan.md`:
- R-072 note 5: "the comment of `src/job/usage.ts` on the owner-message rule cites pi-ai's `Message` at lines 377-381
  of its `types.d.ts`, where `UserMessage` stands; R-076, which counts owner touchpoints through that function, names
  the type right."
- R-098 OP 6: "two private `coordinatorLines` (`src/job/statistics.ts`, `src/project/summary.ts`), and T-25's name scan
  covers two files only; a rename."
- R-159 point 34 (D-217's notes): "`limen stats`' check results and times (point 34) stay with R-076."
- R-152 OP 6: "`limen stats` groups jobs by `<provider>/<model> <thinking>` (`routeText`, `src/job/statistics.ts`) and
  shows no `route.timeout`, the time limit R-152 writes into every record; R-076, the next ticket that changes that
  table, decides how the time limit shows there."

Facts at the commit of R-180 (read by the main session with `git grep` and `sed -n`, D-161 (b)):
1. `src/job/statistics.ts` (`projectStatistics`): the heading, the table by route and role, `landLines` (lands with
   their tokens, cost and lead time), `coordinatorLines` (with `--sessions`), `failedLine`, `notReadLine`. `LeadTime`
   holds `total`, `queue`, `runs` and `review` (`LEAD_PARTS`), each undefined where the records cannot give it, counted
   on `Not read` (`unknownPartsOf`). It reads records through `src/job/record.ts` and transcripts through
   `src/job/usage.ts`, writes nothing and waits for nothing (T-04).
2. Questions (R-068, R-145, R-178, R-180): a job's question lives in its record (`record.question`), a coordinator's in
   `.limen/questions/Q-NNN.json`; `projectQuestions` (`src/owner/questions.ts`) reads both. `Question` holds `kind`
   (`decision`, `request`, `escalation`), `asked`, the optional `ticket` (a coordinator's), `answer` (the quoted answer
   `{ source, quote, commit, at }` of `limen answer`, or the owner's `{ decision, quote, at }` of `decide --answers`)
   and `resolved` (`{ by: "round" | "abandon", at }`, an escalation's). A job's question belongs to the job's ticket.
3. A job's `criteriaRuns` (`CriteriaRun`: `tip`, `startedAt`, `endedAt`, `outcome`, `results`, `runner`, and
   `copiedFrom` for a run a continuation took from its parent at the same tip, R-159).
4. `Route` holds `engine`, `model`, `provider`, `thinking` and `timeout` (R-152, null or absent before it); `routeText`
   gives `<provider>/<model> <thinking>`.
5. `src/project/summary.ts` declares a second private `coordinatorLines` (`limen status`'s coordinator card).
6. `src/job/usage.ts:71`'s comment cites "pi-ai's `Message`, `types.d.ts:377-381`".

Rules: T-40, T-05 (6), z. 10 (a part the records do not hold is named, never guessed), z. 37, T-04 (a read command
writes nothing), T-10 (the width of a line), T-25 (one name, one function), D-057 (4), T-29.

## Change

1. Tests first, failing at the commit of R-180:
   - `test/job/statistics.test.ts`: the questions of a project read from fixture records and question files are counted
     per kind (`decision`, `request`, `escalation`) as asked, answered from sources (a quoted answer), answered by the
     owner (an owner's answer), resolved (an escalation's `round` or `abandon`) and open, with the median time to an
     answer per kind (the answer's or resolution's `at` less `asked`); by cause (`worker`, `reviewer`, … the asking
     job's role, `coordinator`, and `round limit` for an escalation); per landed ticket, the touchpoints of each landed
     ticket over the landed tickets (a question with no ticket is counted apart and named).
   - `test/job/statistics.test.ts`: a land's lead time gains `checks` (the sum over its jobs of each criteria run's
     `endedAt` less `startedAt`, a run with `copiedFrom` not counted twice) and `owner` (the sum over the questions of
     its ticket of the time to an answer or resolution); a run or a question with no end is an unknown part, counted on
     `Not read` as the other parts are.
   - `test/job/statistics.test.ts`: the criteria runs line counts runs by outcome and gives their median time.
   - `test/cli/stats.test.ts`: `limen stats` on a plant with questions of each kind prints the questions section and
     the lead-time line with its six parts (golden), and a project with no question prints "Questions: none".
2. `src/job/statistics.ts`: the questions section after the lands (T-05 (6), T-40, M-08), read through
   `projectQuestions` with the same records `projectStatistics` read; the lead-time parts `checks` and `owner` (M-06) in
   `LeadTime` and `LEAD_PARTS`; the criteria runs line (R-159 point 34); every line within `WIDTH` (T-10).
3. `src/job/statistics.ts`: its `coordinatorLines` is renamed (`sessionLines`, or a name no other file declares), so no
   two private functions share the name (R-098 OP 6, T-25).
4. `src/job/usage.ts`: the comment names pi-ai's `UserMessage` at its own lines of
   `adrian-rebuild/input/vendor/` (R-072 note 5), read from the vendored source.
5. The route table: the time limit (`route.timeout`) is not a column or a split of the table (Decision (2)).
6. `docs/commands.md` (`limen stats`) and `docs/jobs.md` where it lists what `limen stats` reports.

## Out of scope

- `limen stats --signals` (R-138), the forecast (R-146).
- The footer and `limen status` (R-073).
- Owner messages in the coordinator's transcript as touchpoints: D-242 (5) counts questions.

## Acceptance

- AC-1: `node --test test/job/statistics.test.ts` → exit 0.
- AC-2: `node --test test/cli/stats.test.ts` → exit 0.
- AC-3: `node --test test/structure.test.ts` → exit 0.
- AC-4: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-076.fails
  test/job/statistics.test.ts test/cli/stats.test.ts` → exit 0; its run in `outcome.md` → `## Fails before`.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-076.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings src/job/statistics.ts src/job/usage.ts src/project/summary.ts
  test/job/statistics.test.ts test/cli/stats.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7 (judgment): every count and time comes from the records and question files, never from prose or Git; a part
  the records do not hold is named on `Not read`, never guessed or 0 (z. 10); `limen stats` still writes nothing.

## Migration

None: `limen stats` reads; no format changes.

## Risk

- A record written before R-068 has no question, and a question before R-145 no ticket: they are counted as they are,
  the latter apart, so an old project shows fewer touchpoints per ticket than it had; the `Not read` line names none of
  them, since nothing is unreadable.

## Rollback

`git revert $(git log --format=%H --grep='^R-076:' adrian-rebuild)`; nothing on disk changes.

## Decisions

- 2026-12-08 (settled by the night run of 2026-12-07/08 under D-183 and D-186 while writing this ticket from D-241,
  D-242 (5) and the four notes; night defaults, for Adrian to confirm in the morning):
  (1) An escalation's time to an answer is to its `resolved.at`, and it counts as "resolved", apart from "answered from
  sources" and "answered by the owner", since T-05 (6) sets the owner's answers apart from those of the sources and an
  escalation is closed only by the owner's action.
  (2) The time limit stays out of the route table (R-152 OP 6): the table groups by what a route is (provider, model,
  thinking), and a split by limit would add a row at every change of `limits.json`, while the run-time column already
  shows what the limit bounds; `limen show` gives a job's limit with its route (R-160).
  (3) The lead time's two new parts are `checks` (criteria runs, R-159) and `owner` (waiting for the owner), named in
  `LEAD_PARTS` beside `queue`, `job runs` and `review`; the parts are not a partition of the total, as today (a review
  and a run may overlap a wait).
  (4) The criteria runs line counts each job's own runs (not a `copiedFrom` copy) by `outcome`, with their median time
  from `startedAt` to `endedAt` (R-159 point 34's "check results and times").
