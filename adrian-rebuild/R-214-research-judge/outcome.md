<!-- PL: Wynik ticketu R-214 (zamknięty 11.12 w nocy, bramka 4091/4091, recenzja PASS w rundzie 3): wpis `researcher` w `routes.json` to jedna trasa albo
lista dwóch; skaner kolejkuje prośbę z trasami wszystkich przebiegów i odmawia `ROUTE_MISSING` przed kolejką, a
przebieg 3 (sędzia) przekazuje dopiero po zebranych `done` przebiegach 1 i 2 z indeksami źródeł. Runner buduje zadanie
sędziego z raportami w ogrodzeniu, którego żadna linia raportu nie zamknie (runda 2, A-008); runda 2 dzieli też test
przebiegu 3 i wyprowadza liczbę przebiegów z jednej stałej `RESEARCHERS`. Runda 3 dzieli tylko test kolejkowanej prośby
na dwa (walidator pól i kontrola liczby tras), bez zmiany kodu; bramka sesji głównej i `fails-before.mjs` zielone po
każdej rundzie. -->

# R-214 outcome

## What was done

Round 1 made Changes 1–8. Round 2 made the four fixes of `ticket.md` → Decision 1 (see `## Round 2`); the text below
describes the state after round 2. Round 3 split one test of `test/research/requests.test.ts` (Decision 2, see
`## Round 3`) and changed no code, so the text below holds for it too.

- **Change 1, routes** (`src/project/routes.ts`):
  - `copyResearchRoutes(copy)` replaces `copyJobRoute`, whose one caller was the scan. It reads the file once and gives
    `ResearchRoutes`, the routes in run order: the researchers' and then the judge's. A `researcher` entry that is no
    list is read as today (`roleJobRoute`) and serves every researcher. A list must hold `RESEARCHERS` (2) entries;
    each is read by `listEntry` with `jobRouteFields`, so it needs `timeout`. The judge's entry is read as a job role's
    entry.
  - One reader of an entry's fields (T-25): `listEntry<R>(file, value, place, refusal, fields)` is the one reader of
    a list's entry. The team list passes `routeFields` (three words, no time limit). The researcher's list passes
    `jobRouteFields` (`timeout`, then `routeFields`), which a job role's entry takes too (`roleJobRoute`, used by
    `routeIn`). `roleRefusal(role)` builds a role's ROUTE_MISSING. The team list's messages and the job roles'
    messages are unchanged (the existing tests pass as they were).
  - Refusals, each ROUTE_MISSING (exit 4), with the owner's request in `next`:
    - a list of another length: `<file>: researcher: expected one route or a list of 2 routes, got a list of <n>;
      every researcher start refuses until the owner sets the researcher entry, one route of provider, model,
      thinking and timeout or a list of 2 such routes, one per researcher in that file through the owner channel's
      land-owner`;
    - an entry of the list with a bad or missing field: named by its path, such as `researcher.1.timeout`, in the job
      role's words;
    - a missing `researcher` or `judge` entry: today's message of a missing role.
  - `ignoredRoutes`: for a researcher list, each entry's unknown fields are named against the job route's fields
    (`researcher.1.engine`), as a team entry's are. The list itself is no ignored entry.
- **Change 2, the queue** (`src/research/requests.ts`, `seat/research-account.ts`):
  - `QueuedRequest` holds `routes: ResearchRoutes` instead of `route`. `queueRequest(request, routes)` writes it.
  - `queuedOf` reads `version`, `project`, `root`, `folder`, `question` and `routes` (a list of `queuedRouteOf`).
    `readQueuedRequest` then checks the name, as before, and that the list holds one route for each run,
    `QUEUED_ROUTES` (`RESEARCHERS + 1`, round 2). Otherwise it gives `{ why }`. A queued request of R-210's form
    (`route`) is none: "a queued request with a field that is not one of the fields version, project, root, folder,
    question or routes".
  - `checkedRequest` calls `copyResearchRoutes`, so a missing judge route refuses the request before it is queued. The
    order of refusals is unchanged: MODULE_OFF, ROUTE_MISSING, then the scanner's.
- **Change 3, the judge's hand-off** (`seat/research-account.ts`, `src/research/runs.ts`):
  - `runs.ts` exports `RESEARCHER_RUNS` and `JUDGE_RUN`, since round 2 derived from `RESEARCHERS` (`[1, 2]` and 3).
    `advance` walks `[...RESEARCHER_RUNS, JUDGE_RUN]` with today's loop:
    - a collected `failed` run stops the question;
    - a collected `done` researcher's run without its index is fetched first, or waits for the next scan when the
      fetch slot is taken (`sourcesSettled`, unchanged);
    - so run 3 is reached, and handed, only once runs 1 and 2 are collected `done` with their indexes.
  - `advanceRun` hands the next run after a collected `done` run whose sources are settled while `run.n < JUDGE_RUN`.
    A collected run 3 is the last: no hand-off follows it.
  - `handOver` takes `queued.routes[n - 1]`, role `judge` for run 3 and `researcher` for runs 1 and 2. The hand-off
    keeps R-210's form.
  - The judge's run gets no fetch: `sourcesSettled` already fetches only role `researcher` (B4 (a)); its comment now
    says so.
- **Change 4, the judge's task** (`src/research/engine-run.ts`, `src/research/runs.ts`):
  - `runs.ts` exports `sourcesFolder(run)` and `sourcesIndexPath(run)`, the two paths the layout module already built.
    They are absolute, since the scan's state folder is.
  - `launchOf(handOff)` gathers the launch checks: `launchRefusal`, then the role table, then for role `judge`
    `judgeInputs`. Any reason fails the run, kind `launch`, before the job folder is made, so no engine starts.
  - `judgeInputs` reads runs 1 and 2 through `readCollected`. Each gives a part (round 2's form, Decision 1 (1)):

    ``````
    ## Report <n>

    Sources folder: <absolute path of results/<project>.<folder>/<n>/sources>
    Sources index: <absolute path of results/<project>.<folder>/<n>/sources.json>

    <fence>
    <the collected report, without the blank space around it>
    <fence>
    ``````

    `<fence>` is `reportFence(report)`: backticks, one more than the longest run of backticks in the report and at
    least three.
  - The task is `<preamble>\n\n<question>\n\n<part 1>\n\n<part 2>\n`. A researcher's task is unchanged
    (`<preamble>\n\n<question>\n`).
  - A run 1 or 2 that is not collected, does not read, ended failed, or ended done with no report fails the judge's
    run with a reason that names that run (`runWords`) and holds no report's text, such as `run 2 of a question of
    project <id> is not collected, so the judge lacks its report and its engine did not start`. The reader's own `why`
    of an end that does not read names fields only (A-008).
- **Change 5, the steer** (`src/runtime/wrapper.ts`): `["judge", "write your judgment now."]`; the reviewer keeps
  "write your verdict now." (AC-5). The comment of `DEADLINE_ASKS` says it.
- **Change 6, the unit** (`seat/units.ts`): `Description=Limen research: run one researcher or the judge of a queued
  question in a sandbox` (93 characters with the key, T-10); the golden text in `test/seat/units.test.ts`.
- **Change 7, docs and comments** (D-121):
  - `docs/setup.md` → Routes file: the intro says a question's routes are read when the research account queues it. A
    new bullet gives the `researcher` list form, an example, the scan's refusal with `researcher.1.timeout` as the
    example field, and that the queued question keeps the three routes. The module summary says the runner runs "the
    question's two researchers and then its judge, one after the other, though nothing files their reports or the
    judgment yet". The generated limit line of `deadline-steer-percent` follows the registry (round 2).
  - `docs/seat/README.md` → `## Research`:
    - the opening paragraph (two researchers and then the judge; nothing files a report or the judgment);
    - **A request** (the routes of the three runs, the `routes` field);
    - **A question's runs** (run 3, the role per run, the judge handed only after both indexes, a collected run 3 the
      last);
    - **A run's sources** (the judge's run gets none);
    - **A run** (the judge's launch failure, its task's form with the fence of round 2, and the judge's steer);
    - **What a run can read** (a route per opinion; the judge reads the sources by the task's paths).
  - `docs/commands.md` → Research questions (round 2): the two researchers and then the judge run one after the other;
    nothing files their reports or the judgment yet.
  - Headers and doc comments: `seat/research-account.ts` (header, the install's runner line, `advance`,
    `sourcesSettled`, `advanceRun`, `handOver`, `settle`, `checkedRequest`), `src/research/runs.ts` (header, `HandOff`,
    the two exported paths, the run constants), `src/research/engine-run.ts` (header, `judgeInputs`, `reportFence`,
    `jobFolder`), `src/research/requests.ts` (header, `QueuedRequest`, `QUEUED_ROUTES`, the reader and the writer),
    `src/project/routes.ts` (header, `ROUTE_ROLES`, `RESEARCHERS`, `ResearchRoutes`, `copyResearchRoutes`,
    `listEntry`, `ignoredRoutes`), `seat/units.ts` (`researchRunUnits`). Every comment line this ticket writes is within
    120 columns; the over-long line 8 of `src/research/requests.ts` stays for R-202 (its note in `## Tickets`).
- **Change 8, tests** (each listed under `## Fails before`, `## Round 2` and `## Round 3`).

## Proof

All commands were run from the repository root on the working tree, base `a863e9c6`. Round 1's runs:

- AC-1: `node --test test/project/routes.test.ts test/research/requests.test.ts test/research/engine-run.test.ts`:
  exit 0, 60/60.
- AC-2: `node --test test/seat/research-account.test.ts test/seat/units.test.ts test/runtime/wrapper.test.ts`: exit 0,
  102/102.
- AC-3: `npx tsc --noEmit`: exit 0.
- AC-4: `npx biome check --error-on-warnings seat src/research src/project src/runtime test/research test/seat
  test/project test/runtime`: exit 0 (154 files). Its first run exited 1 on three formatting differences (a function's
  parameters on one line, a long `why` object and a test's array); `npx biome format --write` on those three files
  fixed them, and the run above followed.
- AC-5: `git grep -n -F "write your verdict now." -- src/runtime/wrapper.ts`: exit 0,
  `src/runtime/wrapper.ts:83:	["reviewer", "write your verdict now."],`.
- Further suites, which read the changed files:
  - `node --test test/structure.test.ts test/references.test.ts`: exit 0, 88/88.
  - `node --test test/research/runs.test.ts test/research/fetch.test.ts test/research/scanner.test.ts
    test/research/sources.test.ts`: exit 0, 87/87.
  - `node --test test/cli/init.test.ts test/limit-registry.test.ts test/project/owner-files.test.ts`: exit 0, 52/52.
- `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors").
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- The full gate was not run (D-161 (a)); the main session runs it.

Round 2's runs are under `## Round 2` → Proof.

## Fails before

The main session's runs after review round 2's fix (Decision 2):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-214.gate` → exit 0, 4091 / 4091, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-214.fails` → exit 0, the same 6
  files with the code of `HEAD` (`a863e9c6`): 140 tests, 124 pass, 16 fail; among them both tests split by Decision 2,
  "a queued request that holds one route in place of its runs' routes is none, and the reason names the fields a
  queued request holds" and "a queued request whose routes are those of two runs only is none, and the reason says a
  question has two researchers and a judge".

The main session's runs after review round 1's fixes (Decision 1):
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-214.gate` → exit 0, 4090 / 4090, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-214.fails` → exit 0, the same 6
  files with the code of `HEAD` (`a863e9c6`): 139 tests, 124 pass, 15 fail; among them the two tests split from the
  run-3 test ("a scan that collects the judge's run 3 fetches none of the sources its report cites and writes no index
  for it" and "… hands no run after it, then and at the next scan") and the A-008 test of the fenced report.

The main session's runs (protocol step 4, D-146 (7)), round 1:
- `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-214.gate` → exit 0, 4088 / 4088, tools
  869 / 869.
- `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-214.fails` → exit 0. It ran the 6
  changed test files with the code of `HEAD` (`a863e9c6`): 137 tests, 124 pass, 13 fail. The tool names every file as
  failing: `test/project/routes.test.ts` (it fails to load), `test/research/engine-run.test.ts`,
  `test/research/requests.test.ts`, `test/runtime/wrapper.test.ts`, `test/seat/research-account.test.ts`,
  `test/seat/units.test.ts`; among the failing tests "a scan collects a done run 2, fetches its sources and then hands
  run 3 to the runner at once, role judge, with the question and the judge's route", "ROUTE_MISSING: a scan refuses a
  request whose project's copy names a researcher route and no judge route, before it queues it" and "a judge whose
  run 2 holds no collected report fails, kind launch, naming run 2 and no report's text, and starts no engine".

Round 1's implementer ran the new tests against the code at `a863e9c6` (the code unchanged, the tests written). Two
of the tests below changed in round 2: the judge's task test got a new title and form, and the run 3 test was split
(`## Round 2`).

- `node --test test/project/routes.test.ts`: exit 1, the file does not load:
  `SyntaxError: The requested module '../../src/project/routes.ts' does not provide an export named
  'copyResearchRoutes'`.
- `node --test test/research/requests.test.ts`: exit 1, 10/12. Failing:
  - "a queued request holds the request whole and the routes of its three runs in run order, and reads back as
    written": the queue's file holds `route: [ [Object], [Object], [Object] ]`, not `routes`;
  - "a queued request with one route, or with the routes of two runs only, is none, and the reason says which form it
    lacks" (then titled "… is none, and the reason names the field"; split in round 3): the request with `route` reads
    as a queued request, and the one with `routes` is refused as `… question or route`.
- `node --test test/research/engine-run.test.ts`: exit 1, 20/22. Failing:
  - "the judge's task holds the judge's preamble, the question, then each researcher's collected report with the
    absolute paths of its sources folder and index" (round 1's title):

    ```
    + actual - expected
    +   'say The reports agree.\n'
    -   'say The reports agree.\n' +
    -   '\n' +
    -   '## Report 1\n' +
    …
    ```

  - "a judge whose run 2 holds no collected report fails, kind launch, naming run 2 and no report's text, and starts
    no engine": `+ 'done', + null` against `- 'failed', - { detail: 'run 2 of a question of project 0123456789ab is not
    collected, so the judge lacks its report and its engine did not start', kind: 'launch' }`.
- `node --test test/seat/research-account.test.ts`: exit 1, 36/42. Failing:
  - "a scan writes a valid request whole into the queue with the routes of its three runs from its project's copy,
    and removes it from the spool";
  - "ROUTE_MISSING: a scan refuses a request whose project's copy names a researcher route and no judge route, before
    it queues it": `+ 'queued 0c79638215f8.2026-12-10-why-does-url-parse.json\n' + 'handed run 1 …'` against
    `- 'refused 0c79638215f8.2026-12-10-why-does-url-parse.json: ROUTE_MISSING\n'`;
  - "a scan collects a done run 2, fetches its sources and then hands run 3 to the runner at once, role judge, with
    the question and the judge's route";
  - "a scan hands each run of a question its own route: …": `AssertionError: no hand-off of run 1`, since `HEAD`
    refuses the list form, so nothing is queued;
  - "a scan hands no judge while a done run 2 waits for its sources' fetch, and hands it at the scan that writes their
    index": the second scan prints the fetch line and no `handed run 3 …`;
  - "a scan collects the judge's run 3, fetches none of its cited sources and hands no run after it" (split in round
    2): `+ ''` against `- 'collected run 3 of a question of project 60afc7c465e2: done\n'`.

  "a scan collects a failed run 2 and hands no judge, then and at the next scan" passes at `HEAD`, which hands no
  judge at all. It guards the new code.
- `node --test test/runtime/wrapper.test.ts test/seat/units.test.ts`: exit 1, 58/60. Failing:
  - the 80 % steer's table test: `+ '18 min left before the timeout: write your verdict now.'` against `- '18 min left
    before the timeout: write your judgment now.'`;
  - the runner unit's golden text: `+ 'Description=Limen research: run one researcher of a queued question in a
    sandbox\n'` against `- 'Description=Limen research: run one researcher or the judge of a queued question in a
    sandbox\n'`.

## Round 2

Review round 1's notes 1, 5, 6 and 7, as `ticket.md` → Decision 1 settles them, items (1)–(4) and nothing else.

### What changed

1. **The report in a fence** (Decision 1 (1), A-008; `src/research/engine-run.ts`):
   - `judgeInputs` writes each run's part as its heading `## Report <n>`, then the two lines of its sources' paths,
     then the report between two lines of `reportFence(report)`.
   - `reportFence` gives backticks, one more than the longest run of backticks in the report and at least three. A
     closing fence needs at least as many backticks as its opening one, so no line of the report closes the fence;
     a `## Report 2` or `Sources folder:` line in a report stays text inside it. The loop over `matchAll` takes no
     spread of every run into `Math.max`, since a report of up to 1 MiB (`research-end-bytes`) could hold more runs
     than a call takes arguments.
   - The report's bytes are unchanged but for the trim, which `collectedReport` already made. The task holds no
     sentence that tells the judge to treat the reports as data: those words stay R-078's (the ticket's Risk).
   - The module header and the doc comment of `judgeInputs` say the new order and why; `docs/seat/README.md` → **A
     run** describes the fence (Change 7, D-121).
   - Tests (`test/research/engine-run.test.ts`, with two helpers, `judgeTask` and `judgePart`):
     - changed: "the judge's task holds the judge's preamble, the question, then for each researcher's run a
       heading, the absolute paths of its sources folder and index, and its collected report in a fence": the
       order of a part, and a fence of three for a report with no backtick;
     - new: "A-008: a report that holds a fence, a ## Report 2 line and a Sources folder line stays inside a longer
       fence of the judge's task, after the task's own paths": run 1's report holds a fence of four backticks of its
       own, a `## Report 2` line and `Sources folder: /forged/sources`; the expected task, written out in the test,
       has the task's own paths first and the report between two fences of five backticks.
2. **The run 3 test split** (Decision 1 (2), T-29 (3); `test/seat/research-account.test.ts`): "a scan collects the
   judge's run 3, fetches none of its cited sources and hands no run after it" became two tests, with one helper,
   `judgeEnded`, that brings a question to run 3's end file:
   - "a scan that collects the judge's run 3 fetches none of the sources its report cites and writes no index for
     it": the judge's report cites a page of a local server; the server is asked nothing, and run 3 has no index;
   - "a scan that collects the judge's run 3 hands no run after it, then and at the next scan": the hand-offs'
     folder is empty after that scan and after the next.

   Each first asserts that the scan collected run 3, so neither passes when nothing collects run 3, as at `HEAD`. The
   second asserts no journal text, so a fetch line cannot fail it. No code changed for (2).
3. **One constant** (Decision 1 (3), T-25 (2)):
   - `src/project/routes.ts` exports `RESEARCHERS` (2), which reads the list; its comment says the research modules
     derive the runs and the queued routes from it.
   - `src/research/runs.ts`: `RESEARCHER_RUNS` is `1` to `RESEARCHERS`, and `JUDGE_RUN` is `RESEARCHERS + 1`.
   - `src/research/requests.ts`: `QUEUED_ROUTES` is `RESEARCHERS + 1`; the paths of `routes.<i>` and its fields, which
     the reader's reasons name, and the reader's count check derive from it.
   - `ResearchRoutes` is `readonly JobRoute[]`, no longer the tuple `[JobRoute, JobRoute, JobRoute]`, and
     `researcherRoutes` builds `RESEARCHERS` routes (`Array.from` for the one route, `map` for the list). A tuple
     type fixes the count a fourth time, and the reader could narrow the list it reads from the file to that tuple
     only by destructuring three entries or by a cast (T-27 (2)). `handOver` already throws for a run with no route,
     which the reader's count check rules out.
   - The reader's reason keeps its words "two researchers and a judge": `test/research/requests.test.ts` asserts
     them, and a refactor keeps the existing tests passing.
4. **Docs and the registry** (Decision 1 (4), D-121):
   - `docs/commands.md` → Research questions: "On the research account a queued question's two researchers and then
     its judge run one after the other ([Research](seat/README.md#research)); nothing files their reports or the
     judgment, or frees the question's slot, yet."
   - `src/limit-registry.ts` → `deadline-steer-percent`: the reason is "… gets one Limen notice to commit, or give
     its verdict, report or judgment, now", and its generated line in `docs/setup.md` → Limit registry follows (the
     A-084 test compares them).

### Proof

From the repository root on the working tree, base `a863e9c6`:

- AC-1: `node --test test/project/routes.test.ts test/research/requests.test.ts test/research/engine-run.test.ts`:
  61 tests, 61 pass, 0 fail (exit 0).
- AC-2: `node --test test/seat/research-account.test.ts test/seat/units.test.ts test/runtime/wrapper.test.ts`:
  103 tests, 103 pass, 0 fail (exit 0).
- AC-3: `npx tsc --noEmit`: exit 0.
- AC-4: `npx biome check --error-on-warnings seat src/research src/project src/runtime src/limit-registry.ts
  test/research test/seat test/project test/runtime`: exit 0, 155 files. Its first run exited 1 on one line of the new
  A-008 test, which the formatter would break; the line was split by hand into two statements.
- AC-5: `git grep -n -F "write your verdict now." -- src/runtime/wrapper.ts`: exit 0,
  `src/runtime/wrapper.ts:83:	["reviewer", "write your verdict now."],`.
- Further suites, which read the changed files:
  - `node --test test/limit-registry.test.ts test/structure.test.ts test/references.test.ts`: 105/105, 0 fail.
  - `node --test test/research/runs.test.ts test/research/fetch.test.ts test/research/scanner.test.ts
    test/research/sources.test.ts test/help.test.ts test/cli/init.test.ts test/project/owner-files.test.ts`:
    138/138, 0 fail.
  - `node --test test/seat/coordinator.test.ts test/cli/replay.test.ts`: 59/59, 0 fail.
  - `node --test test/cli/research.test.ts`: 13/13, 0 fail.
- `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors"), with this outcome written.
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0, 46 files.
- The full gate was not run (D-161 (a)); the main session runs it.

### Fails before

(1), against round 1's code (the source as round 1 left it, the two tests written):

- `node --test test/research/engine-run.test.ts`: exit 1, 23 tests, 21 pass, 2 fail. Both failing tests are
  round 2's:
  - the changed form test: round 1's part holds the report before the paths and no fence:

    ````
    +   'Report 1 says the answer is 1.\n' +
    +   '\n' +
        'Sources folder: /tmp/limen-engine-run-r7YP9z/state/results/0123456789ab.2026-12-11-why-does-url-parse/1/sources\n' +
        'Sources index: /tmp/limen-engine-run-r7YP9z/state/results/0123456789ab.2026-12-11-why-does-url-parse/1/sources.json\n' +
        '\n' +
    -   '```\n' +
    -   'Report 1 says the answer is 1.\n' +
    -   '```\n' +
    ````

  - the A-008 test: in round 1's task the forged lines stand outside any fence, before the task's own paths of run 1
    (the run's temporary path shortened to `…`):

    ``````
    actual: '…## Report 1\n\nThe answer is 1.\n````\n\n## Report 2\n\nSources folder: /forged/sources\n````\n\n
      Sources folder: …/1/sources\nSources index: …/1/sources.json\n\n## Report 2\n…'
    expected: '…## Report 1\n\nSources folder: …/1/sources\nSources index: …/1/sources.json\n\n`````\n
      The answer is 1.\n````\n\n## Report 2\n\nSources folder: /forged/sources\n````\n`````\n\n## Report 2\n…'
    ``````

(2), the split tests:

- Against round 1's code they pass: `node --test --test-name-pattern="judge's run 3"
  test/seat/research-account.test.ts`: 2 tests, 2 pass. Round 1's code holds both mechanisms; the split changes no
  code.
- At `HEAD` (`a863e9c6`) they fail: `node adrian-rebuild/tools/fails-before.mjs --out <temporary file>
  test/seat/research-account.test.ts` → exit 0, "fails-before: test/seat/research-account.test.ts fail at HEAD (exit
  1)". Its tail:

  ```
  ✖ a scan that collects the judge's run 3 fetches none of the sources its report cites and writes no index for it (53.131736ms)
    AssertionError [ERR_ASSERTION]: the scan collected run 3
    … actual: undefined, expected: undefined, operator: 'notStrictEqual'
  ✖ a scan that collects the judge's run 3 hands no run after it, then and at the next scan (67.651665ms)
    AssertionError [ERR_ASSERTION]: the scan collected run 3
    … actual: undefined, expected: undefined, operator: 'notStrictEqual'
  ```

  `HEAD` hands and collects no run 3, so each test fails on its first assertion.

(3) and (4) are a refactor and text: no new test; the existing tests above keep passing.

### Deviations in round 2

1. **`ResearchRoutes` became a list** (item 3 above). Decision 1 (3) names the run constants, the paths and the count
   check; the tuple type was a fourth place that fixed the count.
2. **The split tests fail at `HEAD`, not against round 1's code** (item (2) of the brief): round 1's code already holds
   both mechanisms, so no test of them can fail against it.
3. **`docs/seat/README.md` → A run** changed with the task's form, which Decision 1 (1) changed (Change 7, D-121);
   Decision 1 names no doc for (1).
4. **The A-008 test asserts the whole task**, as the form test does, so a change of a part's form fails both.

## Round 3

Review round 2's note 1, as `ticket.md` → Decision 2 settles it, and nothing else: tests only, no code changed.

### What changed

`test/research/requests.test.ts` (T-29 (3)): the test "a queued request with one route, or with the routes of two
runs only, is none, and the reason says which form it lacks" became two tests, one mechanism each. A new helper,
`readQueued`, writes a value as the queued request into a new queue folder and reads it back.

- "a queued request that holds one route in place of its runs' routes is none, and the reason names the fields a
  queued request holds": a request of R-210's form, with one `route`. The field validator `queuedOf` refuses it, and
  the reader returns its reason before the count check (`src/research/requests.ts:456-458`). Its comment cites R-214's
  Migration.
- "a queued request whose routes are those of two runs only is none, and the reason says a question has two
  researchers and a judge": `routes` with two routes pass the validator, whose `arrayOf` takes a list of any length,
  and pass the name check. Then the count check refuses them (`src/research/requests.ts:463-467`). Its comment cites
  Change 3: run n's hand-off takes route n.

Each test asserts its whole result, and each of the two reasons is written at one place in the reader. So each test
fails for one reason only.

### Proof

From the repository root on the working tree, base `a863e9c6`:

- `node --test test/research/requests.test.ts`: exit 0, 13 tests, 13 pass, 0 fail.
- AC-1: `node --test test/project/routes.test.ts test/research/requests.test.ts test/research/engine-run.test.ts`:
  62 tests, 62 pass, 0 fail. Round 2 had 61; the split adds one.
- AC-3: `npx tsc --noEmit`: exit 0, no output.
- AC-4: `npx biome check --error-on-warnings seat src/research src/project src/runtime src/limit-registry.ts
  test/research test/seat test/project test/runtime`: exit 0, "Checked 155 files … No fixes applied."
- `node adrian-rebuild/tools/check.mjs`: exit 0 ("0 errors"), with this outcome written.
- `npx biome check --error-on-warnings adrian-rebuild`: exit 0.
- Round 3 changed no file that AC-2 or AC-5 reads, so I did not run them again. The full gate was not run (D-161
  (a)); the main session runs it.

### Fails before

- Against round 2's code, both tests pass (above). Round 2's code already holds both mechanisms, and the split changes
  no code, as with round 2's split of the run 3 test.
- At `HEAD` (`a863e9c6`) both tests fail, as the code shows. I did not run `fails-before.mjs`: it puts its copy of
  `HEAD` in the gate's private TMPDIR, outside the repository, where this round's brief allows no temporary file. At
  `HEAD`, `queuedOf` reads `object([...REQUEST_FIELDS, "route"])` (`git show HEAD:src/research/requests.ts`, line
  404). So:
  - the first test's request with one `route` reads as a queued request, not as `{ why }`;
  - the second test's `routes` is a field the validator refuses, "… question or route" (line 438), and not the count
    check's reason, since `HEAD` has no count check.

  The main session's `fails-before.mjs` run checks this.

### Deviations in round 3

None.

## Deviations from the ticket

1. **No change to `limen status` or `limen migrate --dry-run`.** At `a863e9c6` `limen status` prints no route line
   (`src/project/summary.ts` names no route), and `migrate`'s `missingRouteLines` checks only the coordinator's, the
   worker's and the reviewer's entries. So both already read a `researcher` list as valid. Only `ignoredRoutes`
   changed (Change 1), with a test. No test was added for the other two, since it would pass at `HEAD`.
2. **`copyJobRoute` is removed.** Its one caller, the scan, now calls `copyResearchRoutes`.
3. **The judge's task form** (Change 4 fixes its content and order, not its form; round 2's form is Decision 1 (1)'s):
   a heading `## Report <n>` per run, two labelled lines with the paths, then the report in a fence. The heading, the
   labels and the fence are structure, not prose, so the task holds no text but the preamble, the question, the
   reports and the paths (AC-6). A path line starts with a word, not with `/`: the test's fake engine reads a line
   that starts with `/` as a command.
4. **The length of a queued request's `routes` is checked after the validator**, in `readQueuedRequest`, as the
   request's name is checked there. The boundary module has no fixed-length list validator, and the ticket names no
   change to `src/boundary.ts`.
5. **The engine-run test of a missing report covers one of four reasons**: run 2 not collected. The other three
   (does not read, ended failed, ended done with no report) share its code path and have no test of their own.
6. **The steer test**: the existing table test of `deadlineSteerText` changed its judge line and its title. No new
   test was added.
7. **`handOver` throws** when a queued request holds no route for the run. The reader's count check rules it out;
   the throw only satisfies `noUncheckedIndexedAccess`, and the scan names it as a question it could not advance.

## Unmeasured

- **The judge's run on the seat.** It cannot be measured here, and no M-NN of `plan.md` → `## Measurement` covers it.
  It is seat step 8.2 (T-28 (5)):
  - the judge's engine reads `results/<project>.<folder>/<n>/sources/` and `sources.json` through Pi's `read` under the
    runner's sandbox;
  - the folders are 0755 and the files 0644, from the scan's `StateDirectoryMode=0755` and `UMask=0022`;
  - a question's three runs fit the shared Max window (the ticket's Risk, D-251 (8)).

## Open points

- **`jobRoute(root, "researcher")` with a list-form entry refuses** ROUTE_MISSING (`<file>: researcher: expected an
  object, got [...]`), so `limen spawn researcher` and a researcher continuation refuse, though the file is valid for a
  question. Review round 1's note 3 sent it to R-215's note in `plan.md` → `## Tickets`; research is off by default
  (G1.11).
- **The judge's prompt** (`templates/judge.md`) still names `report-1.md` and `report-2.md` and says the coordinator
  files the judgment, while the task now carries the reports in fences and the paths. Review round 1's note 2 sent it
  to R-078's note (the role's texts are R-078's, Out of scope).
