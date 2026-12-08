<!-- PL: Wynik R-138 (D-193; otwarte punkty 1, 3 i 5 z R-076), szkic implementera z 8.12. `limen stats --signals`
pokazuje powtarzające się wzorce z rekordów, liczone kodem bez modelu, każdy od 3 zdarzeń: rodzaj awarii na trasie,
tickety na limicie rund, dostarczone sterowania według pochodzenia (z prefiksu tekstu, Decyzja 7), pytania do
właściciela według przyczyny i koszt na zamknięty ticket w tygodniach ISO. Do tego trzy poprawki liczenia pytań:
stan `abandoned`, brak przypisania pytania po ostatnim landzie i uszkodzony plik pytania na `Not read`.
Stan: zamknięty 8.12: bramka 3519/3519 (narzędzia 800/800), `fails-before.mjs` 17 z 58 na HEAD, recenzja PASS w rundzie 1. -->

# R-138 outcome: `limen stats --signals`: recurring patterns from the records

Drafted by the implementer on 2026-12-08 under D-161 (a): the tests of the ticket's scope and of the files whose code
the change touches, `npx tsc --noEmit`, `check.mjs` and Biome. The full gate (AC-4) is the main session's.

## Done

1. **Signals (Change 2, Decisions (1)–(3), (7), (8)).** A new file, `src/job/signals.ts`, exports `projectSignals`.
   It renders the signals from the one read of `src/job/statistics.ts` (`readStatistics`, T-25), which reads each
   job's delivered steers only for this view. Each signal is shown only from `SIGNAL_MIN` events. `SIGNAL_MIN` is
   `limitValue("signal-events")` = 3, as `MAX_OPEN_DECISIONS` reads its value. The signals:
   - `failed <kind> on <route>: <n> jobs, newest <id>`, per failure kind and route. The newest is the job that ended
     last, by finish time, else start time, then by id.
   - `tickets at their round limit: <n> (FNNN, …)`. The rounds come from `recordRounds` over the same records, summed
     per ticket number. The limit is `roundLimit` with the coordinator's questions of the one read. A ticket that used
     no round is skipped, since `maxReviewRounds` is at least 1.
   - `steered by <origin>: <n> jobs, <m> steers, most <k> in <id>`. The origin comes from the prefix of
     `steer/delivered/<NNNN>/text`, matched through `ORIGIN_PREFIX`. That map moved from `hook/steering.ts` to
     `src/job/steer-inbox.ts`, and both modules use it (Decision (7)). The minimum counts steers.
   - `questions from <cause>: <n>, <x> per landed ticket`. `causeOf` gives the cause. "Per landed ticket" uses
     `perLandedTicket`, the same function as the report's `Questions per landed ticket` line (M-08).
   - `cost per landed ticket by week: <YYYY-Www> <cost> (<n>) · …`. Weeks are UTC ISO weeks of `landed.at`, and a land
     with no ticket is left out. The signal keeps the latest `COST_WEEKS` (`limitValue("signal-weeks")` = 8) weeks with
     3 landed tickets or more each, and is shown once two such weeks exist (`TREND_WEEKS`).

   Signal lines are indented two spaces under `Signals at 3 or more events (<n> records, <first> to <last>)`. A line
   longer than 100 characters wraps 4 spaces deeper (`wrapped` of `src/owner/questions.ts`; the cost line uses
   `wrappedItems`). With no signal, the view prints the one line `Signals: none at 3 or more events`. `--sessions`
   adds the coordinator's two lines after the signals. The `Not read` line keeps only what limits what the read saw
   (Decision (8)): folders, records, question files, transcript lines, `<n> delivered steers of <id>`, unpriced cost,
   and the two session items with `--sessions`.
2. **Counting fixes (Change 3, Decisions (4)–(6)).**
   - **Abandoned standing.** `QUESTION_STANDINGS` gains `abandoned`, a column before `open`. The header line is now
     exactly 100 characters. An unanswered question of a job with an `abandoned` marker stands `abandoned`. Its wait
     (`waitTime`) ends at `abandoned.at` in the land's owner wait. The median time to an answer and the `Not read`
     count of answer times leave it out, since it was never answered. `Land.questions` now holds the
     `QuestionEntry`s, so the wait can see the asking job's record.
   - **No fallback land.** `questionLand` no longer falls back to the ticket's last land.
   - **Damaged question files.** `projectQuestions(root, reader, unread?)` and `coordinatorQuestions(root, unread?)`
     take an optional array. Given one, a question file that does not parse goes there and the read goes on. The one
     file reader, `questionFile`, returns the BAD_DATA error instead of throwing it, and `coordinatorQuestion` throws
     it as before, so `limen status` keeps its refusal. `limen stats` names such a file as `1 question file that does
     not parse (.limen/questions/Q-002.json)`.
3. **Command and registry (Change 4).**
   - `src/commands/stats.ts` picks the view: `projectSignals` with `--signals`, `projectStatistics` without it.
   - The registry gains the flag `signals`, whose help text reads "print only the recurring patterns, each from 3
     events"; the 3 comes from the limit registry.
   - The summary is now "jobs, tokens, lead time per land; --signals recurring patterns; --sessions coordinator turns"
     (92 characters, 98 with its indent).
4. **Limit registry (T-10).** Two new entries, `signal-events` (3 events) and `signal-weeks` (8 weeks), each with its
   test. The registry's `Unit` gains `weeks`. The table in `docs/setup.md` is regenerated.
5. **Docs (Change 5).**
   - `docs/commands.md`: the regenerated registry section; a paragraph and list for `limen stats --signals` under
     Inspect jobs; the `abandoned` standing under Questions for the owner.
   - `docs/jobs.md:75` (Decision (8)): the two clauses that fixes 1 and 5 made false (the owner wait, and "else in
     that ticket's last land"), the `abandoned` standing, a question file on `Not read`, and a pointer to `--signals`.

Files: `src/job/signals.ts` (new), `src/job/statistics.ts`, `src/job/steer-inbox.ts`, `src/job/rounds.ts`,
`src/owner/questions.ts`, `src/commands/stats.ts`, `src/registry.ts`, `src/limit-registry.ts`, `hook/steering.ts`,
`test/cli/stats.test.ts`, `test/job/statistics.test.ts`, `test/job/signals.test.ts` (new), `test/help.test.ts`,
`docs/commands.md`, `docs/jobs.md`, `docs/setup.md`.

## Proof

- AC-1: `node --test test/cli/stats.test.ts`: exit 0, 34 tests, 34 pass (11 new).
- AC-2: `node --test test/job/statistics.test.ts`: exit 0, 24 tests, 24 pass (4 new, 1 changed).
- `node --test test/job/signals.test.ts`: exit 0, 2 tests, 2 pass (the `signal-weeks` window; the round limit raised
  by one more round, read from the one read's questions).
- Tests of the files the change touches:
  - `node --test --test-concurrency=4 --test-timeout=180000 test/limit-registry.test.ts test/registry.test.ts
    test/job/steer-inbox.test.ts test/job/steer-delivery.test.ts test/job/rounds.test.ts test/hook/steering.test.ts
    test/s4-steering.test.ts test/project/owner-view.test.ts test/atomic-write.test.ts`: exit 0, 121/121.
  - `node --test --test-concurrency=4 --test-timeout=180000 test/structure.test.ts test/references.test.ts
    test/help.test.ts test/cli/status.test.ts test/cli/ask.test.ts test/cli/escalate.test.ts test/cli/answer.test.ts
    test/cli/decide.test.ts test/cli/show.test.ts`: exit 0, 264/264.
  - `test/hook/communication.test.ts test/job/wake-text.test.ts`: exit 0, 119/119.
  - `test/seat/alerts.test.ts test/cli/escalate.test.ts`: exit 0, 87/87.
  - After the last edit: `test/cli/stats.test.ts test/job/statistics.test.ts test/job/signals.test.ts`, exit 0, 60/60.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-138.fails
  test/cli/stats.test.ts test/job/statistics.test.ts`: exit 0 (see `## Fails before`).
- AC-5:
  - `npx biome check --error-on-warnings src/job/signals.ts src/job/statistics.ts src/commands/stats.ts
    src/registry.ts test/cli/stats.test.ts test/job/statistics.test.ts`: exit 0.
  - `npx biome check --error-on-warnings src test hook`: exit 0, 405 files.
  - `node adrian-rebuild/tools/check.mjs`: exit 0, "0 errors".
- `npx tsc --noEmit`: exit 0.
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- AC-4 (full gate): not run, as D-161 (a) directs; the main session runs it.

## Fails before

AC-3, the main session's run on 2026-12-08: `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-138.fails test/cli/stats.test.ts test/job/statistics.test.ts` → exit 0 (both files "fail
at HEAD (exit 1)"); at `1f73fbe9` with the new tests, 58 tests, 41 pass, 17 fail: the eleven `limen stats --signals`
tests (T-04 writes nothing; T-10 wraps; with `--sessions`; delivered steers per origin; tickets at their round limit; a
question file that does not parse; delivered steers it cannot read; no records; a cause of questions; a failure kind
on one route; the cost per landed ticket by week), "a land's owner wait counts an unanswered question of an abandoned
job of its ticket until the job's abandon", "a question asked after its ticket's last land belongs to no land",
"limen stats counts a question file that does not parse on Not read and prints the rest of the report", "limen stats
counts an unanswered question of an abandoned job as abandoned, not open", and the two existing question-table tests
that now expect the `abandoned` column. `test/job/signals.test.ts`, new, fails at HEAD at load (no
`src/job/signals.ts`).

Before the change, both files were also run at HEAD with the change's tests in the working tree:
`node --test test/job/statistics.test.ts` gave exit 1, 24 tests, 20 pass, 4 fail; `node --test
--test-name-pattern=signals test/cli/stats.test.ts` gave exit 1, 11 tests, 11 fail.

`fails-before.mjs` on both files at HEAD: `fails-before: test/cli/stats.test.ts, test/job/statistics.test.ts fail at
HEAD (exit 1)`, 58 tests, 41 pass, 17 fail. The tool exits 0 and keeps the whole run in
`node_modules/.rebuild-review/R-138.fails`. The 17 that fail:

- **11 new `--signals` tests** in `test/cli/stats.test.ts`. The flag does not exist yet:
  ```
  AssertionError [ERR_ASSERTION]: limen stats: unknown flag --signals
  usage: limen stats [--sessions <dir>]
  {"class":"usage","code":"BAD_ARGUMENT","next":"limen stats --help"}
  ```
- **"limen stats counts an unanswered question of an abandoned job as abandoned, not open".** There is no `abandoned`
  column, and the question counts as `open`:
  ```
  +   '  kind        asked  from sources  by the owner  resolved  open  median time to an answer',
  +   '  decision        1             0             0         0     1                         —'
  -   '  kind        asked  from sources  by the owner  resolved  abandoned  open  median time to an answer',
  -   '  decision        1             0             0         0          1     0                         —'
  ```
- **"a land's owner wait counts an unanswered question of an abandoned job of its ticket until the job's abandon".**
  The wait is unknown:
  ```
  + undefined
  - 3600000
  ```
- **"a question asked after its ticket's last land belongs to no land".** The question goes to the last land
  (`+ [ { id: 'Q-001', kind: 'request', … ticket: 'F001' } ]`, `- []`).
- **"limen stats counts a question file that does not parse on Not read and prints the rest of the report".** The read
  throws:
  ```
  Error [LimenError]: …/.limen/questions/Q-002.json: expected JSON, got "{"
    class: 'environment', code: 'BAD_DATA'
  ```
- **The two existing question-table tests** ("… resolved, abandoned and open …" in `test/job/statistics.test.ts` and
  "limen stats on a project with a question of each kind …" in `test/cli/stats.test.ts`). They now expect the
  `abandoned` column.

`test/job/signals.test.ts` is new and fails at HEAD as a whole, since `src/job/signals.ts` does not exist there.

## Deviations

1. **Files outside Change.** `src/owner/questions.ts`, `src/job/rounds.ts`, `src/job/steer-inbox.ts`, `docs/jobs.md`
   and `hook/steering.ts` change, as Decisions (7) and (8) accept. `hook/steering.ts` only imports `ORIGIN_PREFIX`.
2. **The limit registry, `docs/setup.md`, `test/help.test.ts` and `test/job/signals.test.ts`, which the ticket does
   not name.**
   - **Why the registry.** T-10 holds one registry for "every bound in code that … holds back …, a list cut at a count
     … and a time window of a view's list" (the header of `src/limit-registry.ts`). So `SIGNAL_MIN` and the 8-week
     window are registry entries. `SIGNAL_MIN` stays one constant in `src/job/signals.ts` that reads its value there.
   - **What follows from it.** `docs/setup.md` is that registry's generated table. `test/job/signals.test.ts` holds
     the `signal-weeks` test that T-10's Check asks for, named after its module (T-29). `test/help.test.ts` holds the
     help goldens, which the flag changes.
   - **Not registered.** The two-week minimum of the trend stays a local constant (`TREND_WEEKS`). One week is a
     number, not a trend, so it is a definition, not a bound to tune.
3. **One more test file.** `test/job/signals.test.ts` adds a round-limit test: a ticket the owner gave one more round
   is below its limit. It shows that the signal reads that raise from the questions of the one read.

## Open points

1. **Real routes may wrap.** The old routes on the seat (`unknown/openai-codex/gpt-6-astra:high unknown`, 45
   characters) make a `failed` signal wrap onto a second line. That is within T-10, but the line is not a single line.
2. **The limits file is read once per ticket.** `roundLimit` reads `limits.json` of the published copy once for each
   ticket that used a round, a small synchronous read. A project with no published copy then refuses `--signals` with
   NO_PUBLISHED_COPY when some ticket used a round. The plain report reads no copy.
3. **R-076's open points 2, 4 and 6** stay as R-076 left them. Point 4: the help summary still names no questions,
   and the new summary has no room for them.
4. **A `steer/delivered` that is a file** (review round 1, note 2) reads as "no steers delivered": `readdir` gives
   `ENOTDIR`, which `missingPath` takes for absent, so nothing names it on `Not read`; a job's hook creates the folder,
   so only a hand-made file reaches this.
5. **A question file whose id differs from its name** (review round 1, note 3) is counted on `Not read` as a question
   file "that does not parse"; the file is refused either way, only the item's words are loose.

## Unmeasured

- **Signals on the seat's records.** Whether any signal reaches 3 events on the real records, and which ones, is
  `unmeasured` here. It is read on the seat at stage 9.1 with M-11 (failure kinds and rounds per ticket) and M-08
  (owner touchpoints by cause). Whether the signals help the owner learn from the runs is D-193's step 2 and later,
  which are outside the rebuild.
