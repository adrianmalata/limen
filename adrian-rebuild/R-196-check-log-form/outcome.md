<!-- PL: Wynik R-196 (szkic implementera): krok checks czyta `id` każdego przebiegu jako dodatnią bezpieczną liczbę
całkowitą i zapisuje w rekordzie `.limen/checks/<sha>` rosnące, unikalne numery nieudanych przebiegów (pole opcjonalne
`runs`, wersja 1, więc rekord a0.7.0 nadal się czyta). Nagłówek wake'a `check` podaje dla każdego numeru polecenie
`gh api` listujące joby przebiegu i jedno polecenie logu joba z dosłownym `<job id>`. Testy padały przed zmianą;
odpowiedź z więcej niż 100 przebiegami to dodatkowa straż poza literą ticketu. Stan: zamknięty, bramka zielona,
recenzja PASS w rundzie 1; sprawdzenie gh seata w kroku 8.5. -->

# R-196 outcome

## What was done

- Change 1, `src/runtime/checks-step.ts`: `runOf` also reads each run's `id` with `numberIn({ integer: true, min: 1 })`
  (a positive safe integer, T-27 (2)). A run without an id, or with another value, fails the read as damaged data, the
  same as a bad status: the step prints the `could not read the check runs …` line, counts the failed read, and writes
  no record and no wake. A failed commit's record gets the ids of the runs whose conclusion is in `FAILING`, without
  duplicates (`Set`) and ascending (numeric sort). The file's header comment now says that the step reads each run's
  status, conclusion and id, and that no name, URL or text of GitHub's answer reaches a file or a wake.
- Change 2, `src/project/check-records.ts`: `CheckRecord` has the optional field `runs?: readonly number[]`, and the
  version stays 1. The validator knows the key `runs`. When `runs` is present, each item must be a positive safe
  integer. `readCheckRecord` then checks the list as a whole: 1 to 100 ids (`RUN_IDS`), each larger than the one before
  it. Otherwise it gives `BAD_DATA` with the field `runs` and the expectation "1 to 100 run ids, ascending and each
  once". This is the same post-parse pattern the function already uses for `sha`. `src/boundary.ts` exports no way for
  a validator to refuse a whole list, and that file is outside the ticket. A record without `runs`, as a0.7.0 writes
  it, still reads. `checkRecord(sha, at, failed, runs)` now takes the ids. The file's header comment now says that a
  record holds only a commit id, times, counts and run ids.
- Change 3, `src/project/project-wake.ts` `checkHeader`: when the record has `runs`, the header puts these parts after
  the checks page, in the record's order: `the jobs of failed run <id>: gh api repos/<repository>/actions/runs/<id>/jobs
  --jq '.jobs[] | [.id, .conclusion, .name] | @tsv'` for each id, then `a job's log: gh api
  repos/<repository>/actions/jobs/<job id>/logs`, then `open a fix ticket`. All parts are joined by `; `, and the
  literal `<job id>` stays in the text. Without `runs`, the header is the same as before (the existing test proves it
  byte for byte). The repository comes from the repository file, as the checks page's does. The jq filter is the
  constant `JOBS_FILTER`. The file's header comment and the comment of `checkHeader` say that the header holds the
  record's validated ids and the commands Limen builds from them and the repository file.
- Change 4, `docs/commands.md` → Seat sweep, **Checks**: the record now holds the ids of the failed runs. The paragraph
  gives the header's new form, with one jobs part for each id and the literal `<job id>`. It gives the reason: the
  seat's `gh` prints no log of a workflow run through `gh run view --log` (A-110). It says that an a0.7.0 record has
  neither command, and that the step and the reader take an id only as a positive integer. The list of failed reads
  now includes a run without a positive integer id and an answer that lists more than its page of 100. The folder
  "holds only commits, times, counts and run ids".
- Change 5, tests, written first:
  - `test/runtime/checks-step.test.ts`, three new tests:
    - "R-196: a failed commit's record holds the ids of its failed runs, ascending and once each, and no other run's
      id". It uses failure 3002, success 3001, timed_out 2999, cancelled 3000 and failure 3002 again, and expects
      `[2999, 3002]`.
    - "R-196: a run whose id is missing or no positive safe integer fails the read as damaged data and leaves no
      record". It tries a missing id, `"1000"`, `0` and `2 ** 53`, and expects four failed-read lines, no record, no
      wake and 4 failed reads.
    - "R-196: an answer that lists more runs than one page holds fails the read and leaves no record". It tests the
      extra guard (see Deviations).
    - `answerOf` takes an optional `id` for each run, and an `id` of `undefined` leaves it out.
  - `test/project/project-wake.test.ts`, two new tests:
    - "R-196: the check wake's header names the jobs command of each failed run of its record, then the command of a
      job's log". It uses ids 47710988965 and 47710988970 and checks the exact header.
    - "R-196: the check wake has no header while its record's run ids are not 1 to 100 ascending positive safe
      integers". It tries `[]`, `[2, 1]`, `[1, 1]`, `[0]`, `["1"]`, `[1.5]`, `[2 ** 53]`, `"1"` and 101 ids, which
      give no header, and 100 ids, which give a header.
    - The existing header test is renamed "the check wake's header of a record without run ids, as a0.7.0 writes it,
      …". Its expected text is unchanged, so it is the "a record without `runs` gives today's header" test of
      Change 5.
    - `failedCheck` takes optional `runs`.
- Tests the change broke, updated without weakening them:
  - `test/runtime/checks-step.test.ts`, "R-122: no run name, title or URL of GitHub's answer reaches the record, the
    state, the wake or its header": it used to filter on any `/actions/runs/`. The header now names Limen's own `gh api
    repos/example/repo/actions/runs/<id>/jobs`, built from a validated id. The filter is now the run's URL as GitHub
    gives it (`github.com/example/repo/actions/runs/`), and `NAME` (the run's name and title) is checked as before.
    Its comment says why.
  - `test/cli/sweep.test.ts`, "the sweep's checks step reads the check runs of the published commit and leaves the
    check wake of a failed one": the fake GitHub answer had no run `id`, so the read now failed as damaged data
    (`ENOENT` on the wake file, verified once with the old fixture). The run now has `id: 47710988965`, as GitHub's
    answer always does.

## Proof

Each command was run from the repository root.

- Before the change (tests written, source unchanged):
  - `node --test test/runtime/checks-step.test.ts` exited 1: tests 20, pass 17, fail 3.
    - The record test failed: `+ undefined` against `- [2999, 3002]`.
    - The id test failed: `actual: [ [ false ], true, [ 'check-0123456789ab' ], undefined ]`, `expected: [ [ true,
      true, true, true ], false, [], 4 ]`. The read without an id succeeded and wrote a record and a wake.
    - The page test failed: `actual: [ [ false ], true ]`, `expected: [ [ true ], false ]`.
  - `node --test test/project/project-wake.test.ts` exited 1: tests 16, pass 14, fail 2.
    - The header test failed: `+ undefined` against the expected header. The old validator refuses the key `runs`, so
      the record reads as damaged.
    - The validator test failed on the 100-id case: `'undefined'` against `'string'`.
- AC-1: `node --test test/runtime/checks-step.test.ts` exited 0: tests 20, pass 20, fail 0.
- AC-2: `node --test test/project/project-wake.test.ts` exited 0: tests 16, pass 16, fail 0.
- AC-3: `npx tsc --noEmit` exited 0.
- AC-4: `npx biome check --error-on-warnings src/runtime/checks-step.ts src/project/check-records.ts
  src/project/project-wake.ts test/runtime/checks-step.test.ts test/project/project-wake.test.ts` exited 0, with
  `test/cli/sweep.test.ts` added: "Checked 6 files … No fixes applied."
- AC-5: `git grep -n "actions/jobs/<job id>/logs" -- src/project/project-wake.ts docs/commands.md` exited 0, with hits in
  `docs/commands.md:486` and `src/project/project-wake.ts`.
- AC-6 (judgment): the ids pass `numberIn({ integer: true, min: 1 })` in the step before they are written, and again
  in the record's reader, together with the list check. The header builds its URL and commands only from the
  repository file and those ids. The R-122 test above still finds no run name, title or GitHub URL in the record, the
  state, the wake file or the header.
- Related suites: `node --test --test-concurrency=4 test/structure.test.ts test/references.test.ts
  test/limit-registry.test.ts test/help.test.ts test/hook/wake.test.ts test/seat/alerts.test.ts test/cli/sweep.test.ts`
  exited 0: tests 333, pass 333, fail 0.
- `node adrian-rebuild/tools/check.mjs` exited 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild` exited 0.
- The full gate was not run (D-161 (a)); the main session runs it.

## Deviations from the ticket

- An extra guard in `listed` (`src/runtime/checks-step.ts`): an answer that lists more than `PAGE` (100) runs fails the
  read with `gh api listed <n> runs, more than its page of 100`, and the test is listed above. The reason: Change 2
  bounds a record to 100 ids, and fact 5 takes one page of at most 100 runs as given. Without the guard, a damaged
  answer with 101 failed runs would write a record that its own reader refuses. Its wake would then never be delivered,
  and the commit would stay settled (T-10: a limit is enforced where the artefact is made). The ticket does not name
  this guard. It changes only the file of Change 1 and adds no call.
- Two test files outside Change 5's list were changed, only so that the existing tests keep their intent. The R-122
  test in `test/runtime/checks-step.test.ts` (a file Change 5 does name) changed its filter. The fixture of
  `test/cli/sweep.test.ts` got a run id.
- The whole-list check of `runs` sits in `readCheckRecord`, not in the validator, because `src/boundary.ts` (outside
  the ticket) has no exported way to refuse a whole list. The error is the same typed `BAD_DATA` with the file and the
  field `runs`.

## Unmeasured here

- Whether the seat's gh 2.46.0 accepts `--jq '.jobs[] | [.id, .conclusion, .name] | @tsv'` and prints the failed job's
  log through `gh api repos/<repository>/actions/jobs/<job id>/logs`: `unmeasured`. `plan.md` → `## Deployment` step
  8.5 checks it on the seat. No `## Measurement` metric (M-NN) covers it.

## Fails before

The main session's own run (protocol step 4): `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-196.fails` → exit 0. It ran the three changed test files at HEAD
(`test/cli/sweep.test.ts`, `test/project/project-wake.test.ts`, `test/runtime/checks-step.test.ts`): 101 tests, 96
pass, 5 fail. The 5 that fail are the new tests:

- `✖ R-196: the check wake's header names the jobs command of each failed run of its record, then the command of a job's log`
- `✖ R-196: the check wake has no header while its record's run ids are not 1 to 100 ascending positive safe integers`
- `✖ R-196: a failed commit's record holds the ids of its failed runs, ascending and once each, and no other run's id`
- `✖ R-196: a run whose id is missing or no positive safe integer fails the read as damaged data and leaves no record`
- `✖ R-196: an answer that lists more runs than one page holds fails the read and leaves no record`

The changed tests of `test/cli/sweep.test.ts` (a run id added to the fake answer) and the R-122 test (its filter) pass
at HEAD, since the older step ignores the id and the older header names no `actions/runs/`.

## Gate

`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-196.gate` → exit 0: 3657 tests, 3657 pass,
then 800 tests, 800 pass; 0 fail.

## Review

Round 1 `PASS` (`review.md`): AC-1–AC-6 met, five notes, none blocking, each accepted with its reason.

## Open points

1. The header's length has no bound: a record of 100 failed runs gives a header of about 13 KB, which the hook injects
   whole (review note 5). A project's workflows give a few runs per commit; R-085, which sets the context-message
   budgets, is where a bound on a wake's header belongs.
