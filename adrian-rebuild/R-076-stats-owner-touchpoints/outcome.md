<!-- PL: Wynik R-076 (T-40, T-05 (6), M-06, M-08; D-241, D-242 (5)), szkic implementera nocy 7/8.12. `limen stats`
liczy teraz pytania do właściciela: tabela według rodzaju (zadane, ze źródeł, od właściciela, rozstrzygnięte, otwarte,
mediana czasu do odpowiedzi), linie według przyczyny i na wylądowany ticket; czas realizacji ma dwie nowe części
(`checks` i `owner wait`), a osobna linia liczy przebiegi kryteriów. Wspólna reguła biletu pytania przeszła do
`src/job/rounds.ts` (T-25 (2)). Stan: zamknięty w nocy 7/8.12 (bramka 3450/3450, recenzja PASS w rundzie 1; trzy
punkty otwarte dla R-138). -->

# R-076 outcome: owner touchpoints and questions in `limen stats`

Drafted by the implementer on 2026-12-08, in the night run (D-161 (a)): the tests of the ticket's scope,
`npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-5), the `fails-before.mjs` run (AC-4) and the review are
the main session's, whose runs and decisions closed it. `ticket.md` → Decisions (1)–(4) are followed as written.

## Done

1. **Questions section (Change 2, T-05 (6), T-40, M-08).** `src/job/statistics.ts` reads the questions through
   `projectQuestions` with a reader over the records the count already read (`readerOf`), so an archived job's question
   counts too, and prints, after the lands:
   - `Questions (<n>, <first day> to <last day>)` and a table, aligned as the jobs table (`aligned`, now shared by
     both), with a row per kind (`decision`, `request`, `escalation`): asked, `from sources` (a quoted answer),
     `by the owner` (an answer with `decision`, R-180's shape), `resolved` (an escalation's `resolved`, Decision (1)),
     `open` (none of these, D-242 (5)), and the median time to an answer (the answer's or resolution's `at` less
     `asked`);
   - `Questions by cause: …`: the asking job's role (`unknown` for a record with none), `coordinator`, and `round limit`
     for an escalation, the most frequent first;
   - `Questions per landed ticket (<n> tickets): <all> · decision … · request … · escalation …`: the questions of the
     landed tickets over their number, `—` with none landed; then `Questions of no ticket: <n>` when there are some.
   - `Questions: none` when the project has no question.
2. **Lead time parts `checks` and `owner` (Change 2, M-06, Decision (3)).** `LeadTime` and `LEAD_PARTS` gain `checks`
   (shown `checks`: the sum of the land's jobs' own criteria run times, a run with `copiedFrom` left to its parent) and
   `owner` (shown `owner wait`: the sum of the land's questions' times to an answer or resolution). A run or a question
   with no end, and a migrated record, makes the part unknown, counted on `Not read` as `the checks of <n> lands` and
   `the owner wait of <n> lands`. A question belongs to at most one land (`questionLand`): the land of the job that asked
   it, else the first land of its ticket that landed after it was asked, else that ticket's last land (the rule
   `landsOf` already applies to a reviewer). `landsOf` takes the questions as a second, required argument, and `Land`
   gains `questions`.
3. **Criteria runs line (Change 2, R-159 point 34, Decision (4)).** `Criteria runs (<n>): <outcome> <count> · … ·
   median time <t>`: each job's own runs (no `copiedFrom` copy) by outcome in `RUN_OUTCOMES` order, the median over the
   runs with a start and an end; `Criteria runs: none` when no job has one. `Not read` names `the time of <n> criteria
   runs` that ended with no time, and `the time to an answer of <n> questions` answered or resolved with none.
4. **Width (Change 2, T-10).** The lead time is two lines: `Lead time per land (median): <total>`, then its five parts,
   wrapped at `WIDTH` (`wrappedItems`, continuation lines indented by two spaces); the cause, per-ticket and criteria
   runs lines wrap the same way; the questions table is 89 characters wide.
5. **Rename (Change 3, R-098 OP 6, T-25).** `coordinatorLines` of `src/job/statistics.ts` is `coordinatorSessionLines`;
   `src/project/summary.ts` keeps the only `coordinatorLines`.
6. **Comment (Change 4, R-072 note 5).** `src/job/usage.ts`: `PiWords` cites pi-ai 1.5.1's `UserMessage`,
   `dist/types.d.ts:377-381`, read in `adrian-rebuild/input/vendor/pi-ai/package/dist/types.d.ts` (`Message` is line
   450, the union).
7. **Route table (Change 5, Decision (2)).** No change to the table; `routeText`'s comment names why the time limit is
   no part of a route there.
8. **Docs (Change 6).** `docs/jobs.md` → The job record: the six parts of the lead time, the questions section, the
   criteria runs line and the two new `Not read` items. `docs/commands.md` → Questions for the owner: what `limen stats`
   counts of the questions.
9. **One `questionTicket` (T-25 (2)).** `src/owner/decision-changes.ts` held a private `questionTicket` (a job's
   question → its job's ticket, a coordinator's → its `ticket`), the rule `limen stats` needs too; it moved, exported, to
   `src/job/rounds.ts` beside `ticketNumberOf`, and both callers import it there.
10. **Tests (Change 1).** `test/job/statistics.test.ts`: 11 new tests (checks with a copied run, owner wait of a job's
    and a coordinator's question, an escalation's wait to its resolution, a run and a question with no end, the
    questions per kind, by cause, per landed ticket, the criteria runs line, `Not read`, T-10 wrap); two existing lead
    time tests now expect the two new parts. `test/cli/stats.test.ts`: a new golden on a project with a question of each
    kind (from `Lands` to the end: the lead time with its six parts, the questions section, the criteria runs line);
    every existing golden gains `Questions: none` and `Criteria runs: none`, and the lands' goldens the parts line and
    the migrated land's two new unknown parts.

## Fails before

`node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-076.fails test/job/statistics.test.ts
test/cli/stats.test.ts` → exit 0 ("fail at HEAD (exit 1)"), the main session's run before review round 1: 43 tests,
20 pass, 23 fail, each for the expected reason, the same 13 and 10 as the implementer's runs under `## Proof` (HEAD
prints no questions section, no criteria runs line and no lead-time parts `checks` and `owner wait`).

The main session's runs (D-161 (a)): AC-5, `node adrian-rebuild/tools/gate.mjs --out
node_modules/.rebuild-review/R-076.gate` → exit 0 (3450 / 3450 tests, and the tools' 800 / 800); AC-4 as above.

## Proof

From the repository root, on the tree of the change.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/job/statistics.test.ts` (AC-1) | 0 | 20 / 20 pass |
| `node --test test/cli/stats.test.ts` (AC-2) | 0 | 23 / 23 pass |
| `node --test test/structure.test.ts` (AC-3) | 0 | 84 / 84 pass |
| `node --test test/cli/decide.test.ts test/job/rounds.test.ts test/references.test.ts test/registry.test.ts` | 0 | 85 / 85 pass |
| `node --test test/help.test.ts test/templates.test.ts test/limit-registry.test.ts test/job/criteria-runs.test.ts` | 0 | 51 / 51 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings` on AC-6's five files, `src/job/rounds.ts`, `src/owner/decision-changes.ts` and `src/commands/stats.ts` (AC-6) | 0 | 8 files |
| `node adrian-rebuild/tools/check.mjs` (AC-6) | 0 | "0 errors" |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

`test/structure.test.ts` holds T-04's two walks: both pass with `MIXED_COMMAND_FILES` empty and `READ_WAITS`
unchanged; `limen stats` now reaches `src/owner/questions.ts` and `src/job/rounds.ts`, which `limen status` and the wake
reach already. `test/registry.test.ts` holds the parameterised T-04 read test, which runs `limen stats` on a read-only
`.limen/`.

Before the change, with the new tests and the code of HEAD:

- `node --test --test-reporter=spec test/job/statistics.test.ts` → 20 tests, 7 pass, 13 fail: the 11 new tests and
  the two changed lead time tests. The section tests get no line (`actual: []`, e.g. expected `'Questions (4,
  2026-11-02 to 2026-11-04)'` and the table); the lead time tests get no `checks` and `owner` (e.g. `[undefined,
  undefined]` where `[undefined, 0]` is expected); the T-10 test gets one lead time line with no `  owner wait …` line.
  The 7 that pass are the earlier tests the change leaves as they were.
- `node --test --test-reporter=spec test/cli/stats.test.ts` → 23 tests, 13 pass, 10 fail: the new golden and the nine
  goldens that now hold `Questions: none`, `Criteria runs: none` or the parts line; HEAD prints none of them.

## Deviations

1. **Files beyond Change's list.** `src/job/rounds.ts` and `src/owner/decision-changes.ts` (Done 9): T-25 (2) moves a
   rule a second module needs to one place instead of a second copy. `src/owner/questions.ts`, the module of
   `QuestionEntry`, would import `ticketNumberOf` from `src/job/rounds.ts`, which imports `coordinatorQuestions` from
   it, an import cycle; `src/job/rounds.ts` already holds `ticketNumberOf` and both callers import from it.
   `src/commands/stats.ts`: its doc comment, which listed the report's sections, names the two new ones.
2. **The new name is `coordinatorSessionLines`**, not `sessionLines`: `Skipped.sessionLines` is a field `notReadLine`
   reads, and one name for a function and a field in one file reads as one thing (T-18).
3. **The lead time is two lines** (Done 4): its six parts on one line are 120 characters at the fixture's times, past
   `WIDTH`; the total stays on `Lead time per land (median): …`, and the parts follow.
4. **The sixth part shows as `owner wait`** (key `owner`, Decision (3)): `Not read` says `the owner wait of 1 land`,
   where `the owner of 1 land` would misread.
5. **A migrated land's checks and owner wait are unknown**, not 0: a migrated record holds no criteria run and no
   question whatever it had (AC-7, z. 10, as its queue part, D-057 (4)). This adds `the checks of 1 land · the owner
   wait of 1 land` to the `Not read` of the two existing goldens with a migrated land.
6. **A question's land** (Done 2): the ticket says "the questions of its ticket"; the land of the job that asked it
   comes first, so a job of no ticket still counts its question in its own land, and the reviewer's rule makes a
   question count in at most one land when a ticket landed twice.
7. **Order of the report:** lands, questions, criteria runs, then (with `--sessions`) the coordinator's lines, failures,
   `Not read`.
8. **Width of the rest.** The lines this change adds or changes fit `WIDTH`; the jobs table, the `Lands` line, the
   `Coordinator` lines and `Not read` stay as they were, past 100 characters (`Not read` is one line by R-129's test).

## Unmeasured

- M-06 (lead time per ticket, split into queue, job runs, checks, review and waiting for the owner): the parts are
  computed from records here; the before/after values come from `limen stats` on the seat's projects (B.3, 9.1).
- M-08 (owner touchpoints per landed ticket, by kind and cause): counted from records and question files here; the
  before value (owner messages per ticket in the coordinator transcripts) and the after value are read on the seat.

## Open points

1. **"Open" and an abandoned job.** D-242 (5) names three standings, so an unanswered question of an abandoned job
   counts as `open` here, where `limen status` (`isOpen`) lists it as closed; its land's owner wait is then unknown. An
   end at the job's `abandoned.at` would give it a time; no ticket asks for it.
2. **An escalation of a ticket that left the lanes** and has no `resolved` counts as `open`: `limen stats` reads no
   lane of `spec/` (AC-7), where `limen status` drops it (R-178 Decision (4)).
3. **A damaged question file** ends `limen stats` with `BAD_DATA` (through `projectQuestions`, as `limen status`),
   where a damaged record is counted on `Not read`.
4. **The help summary** of `limen stats` ("jobs by route and role, tokens and lead time per land; --sessions adds
   coordinator turns") does not name the questions; with them the help line would pass 100 characters (`review.md`,
   round 1, note 7, accepted).
5. **A question after its ticket's last land** (`review.md`, round 1, note 4): a coordinator's question asked after the
   ticket's last land goes to that land, so its time enters a lead time that had ended.
6. **One `Not read` test for two parts** (`review.md`, round 1, note 2): unknown checks and unknown owner wait are
   checked together, on the one line that names both.

Points 1, 3 and 5 need code of `limen stats`; R-138 (`limen stats --signals`), which reads the same counts next, is the
ticket that takes them (D-092, `review.md`, round 1, notes 3, 4 and 6).
