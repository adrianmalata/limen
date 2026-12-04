<!-- PL: Wynik R-068 (noc 4–5.12, zamknięty: bramka zielona, review PASS w rundzie 3): pytania do właściciela są rekordami,
`limen ask --kind decision|request` sprawdza w kodzie każdą część (QUESTION_PARTS), pytanie workera trafia do jego
`record.json`, a koniec joba daje stan `needs-decision`; pytanie koordynatora to plik `.limen/questions/Q-NNN.json`.
`limen answer` zamyka pytanie cytatem stojącym w linii pliku kopii opublikowanej i podaje w `next` gotowe `limen
continue`, a wybudzenie, toast, `limen status`, `limen show`, alert `escalation` po `wakeGrace`, limit
`maxOpenDecisions` i gotowe prośby w `next` odmów plików właściciela działają. Po nieudanej bramce (Decyzja (7)
ticketu) poprawione jedno oczekiwanie w `test/s3-finish-wake.test.ts`. Runda poprawek po review 1 (Decyzja (8)): wrapper
kończy silnik, gdy wywołanie `limen ask` wróciło, `needs-decision` jest wybierane z rekordu pod blokadą, a linie `limen
status` mają do 100 znaków także przy słowie dłuższym niż linia. Runda po review 2 (Decyzja (9)): wrapper ocenia koniec
wywołania zdarzenie po zdarzeniu, więc koniec `ask` i start kolejnego wywołania w jednej porcji też kończą silnik
(nowy test ze słowem `join` fałszywego silnika), a test bez asercji, która nie mogła zawieść, mówi tylko, co dowodzi.
-->

# R-068 outcome: `limen ask` and `limen answer`, typed questions in the record

## What was done

1. Registry (Change 1), `src/registry.ts`: a group `owner` with the header "Owner conversation: questions, answers and
   decisions that involve the owner", after the jobs' group, and two entries of object `owner`:
   `ask --kind decision|request …` "put a decision or a request to the owner" (abbreviated, `--kind` required) and
   `answer <Q-NNN> --source <path:line> --quote <text>` "close a question with a quote from a file on main"; both `ids:
   ["question"]`. Thin handlers `src/commands/ask.ts` and `src/commands/answer.ts` go through `operationHandler` (T-38).
   `answer` declares `COORDINATOR_ONLY` as `steer` does. The help golden (`test/help.test.ts`) and the generated section
   of `docs/commands.md` hold the two lines.
2. The fields (Change 2), `src/owner/question-changes.ts` → `checkedParts`: flags of plain words, `--question`,
   `--know`, `--option` (repeatable), `--recommend`, `--because`, `--committed`, `--blocked`, `--rule`, `--need`,
   `--without`. The shapes: a worker's decision needs question, know, 2–3 options, recommend, because, committed,
   blocked; the coordinator's decision the same with `--rule` instead of committed and blocked; a request needs, without,
   question and no option. A part missing or empty, options outside 2–3, or a part of another shape refuse with one code,
   `QUESTION_PARTS` (exit 1), whose message names every one; an unknown flag stays the parser's exit 2. A `--rule` of the
   form `path#anchor` must name a file of the published copy and a heading whose anchor (lower case, punctuation left
   out, each space a hyphen) is `anchor`, else `RULE_NOT_FOUND`; any other text is the reason in words. The rendered
   block (`src/owner/questions.ts` → `questionBlock`) uses T-15's literal labels: `Q-007 (decision): <question>`,
   `Per <path#anchor> you decide.` or the reason, `What I know:`, `Options: a) …; b) …`, `I recommend <x>, because …`,
   `Committed:`, `Blocked:`; a request `Q-008 (request)`, `I need:`, `Without it I do now:`, `Question:`.
3. Who asks (Change 3): a process in a job's scope is that job: `LIMEN_JOB_ID` and `LIMEN_CONTEXT_ROOT` only say where
   its record is (`inheritedPlanning`, which also checks that the record names this worktree), and the scope's job must
   be the one the hint names; the record must be a running worker of no group (`ASK_NOT_WORKER` otherwise), that asked
   no question yet (`QUESTION_ASKED`), and it asks a decision only (`ASK_KIND`). The question goes into the running
   record (`question`, an optional field; `RECORD_VERSION` stays 1) by the one writer, `transition`. Every other process
   asks only as the registered coordinator (`registeredCoordinator`, `NOT_COORDINATOR`), into `.limen/questions/
   Q-NNN.json`. Numbers: one more than the highest of the project's records, its job archive and the coordinator's files,
   from `Q-001`, under the lock `.limen/questions/.lock`; `src/outcome.ts` takes `Q-\d{3,}`.
   `needs-decision` joins `JOB_STATES` and `TERMINAL_STATES`; `src/job/finalize.ts` makes a `done` end of a record that
   holds a question `needs-decision` through the same terminal transition (see Deviations 1). `parseJob`, the picture's
   live states and the human view take the state.
   Review round 1 (ticket `## Decisions` (8) 1 and 2):
   - The wrapper ends the engine once the ask has returned (`src/runtime/wrapper.ts`): after a batch of the engine's
     events in which a tool call ended with no other call pending right after that end, `askedQuestion` reads the
     record (review round 2, ticket `## Decisions` (9) 1: `recordEvents` sets `Seen.returned` at that event, so a call
     that started later in the same batch no longer hides the end, and the end follows the order of the events, not
     how they were cut into chunks), and a record that holds a question makes the wrapper end the engine as an exhausted
     limit does (`endEngine`: a TERM to its process group, the grace, then `finalizeJob`), with the end `done`, detail
     `the worker asked Q-NNN with limen ask`, which the question
     makes `needs-decision`; the log line is `question Q-NNN asked; TERM sent to process group <pid>`. `exhaust` is now
     `endEngine` with a failure, and `exhausted` and `exhaustionTermination` are `ownEnd` and `ownTermination`, since
     the wrapper ends its engine for a limit or for a question. The question is read from the record, never from the
     call's text (z. 2).
   - `needs-decision` is chosen under the job's lock: `transition`'s `to` (`src/job/record.ts`) takes a function of the
     record the lock holds, called before `prepare`, and `finalizeJob` passes `endState`, so its log line, its state and
     a reviewer's review all follow the record under the lock, not the one it read before (`limen stop <id> "done: …"`
     racing a worker's `ask`).
4. Output (Change 4): a job's `ask` prints `Question Q-001 is recorded. End your turn; the job waits for the answer.`,
   `next` null, `ids.question`; the coordinator's prints its block.
5. `answer` (Change 5): validate checks the registered coordinator, the number's form (`BAD_QUESTION_ID`, usage), the
   source's form (`BAD_SOURCE`, usage: `path:line`, relative, no `..`), the question (`QUESTION_NOT_FOUND` with `next`
   `limen status`, `QUESTION_CLOSED` when answered or its job abandoned, `JOB_NOT_FINISHED` while its job runs), and the
   quote verbatim in that one line of the published copy (`copiedTree`/`copiedText`): `SOURCE_NOT_FOUND`,
   `QUOTE_NOT_FOUND`, which shows what the line holds. Both the question's state and the quote's commit are held facts.
   Apply writes `{source, quote, commit, at}`: into a finished record by a new marker of `writeMarker`, `answered` (once;
   another answer is `MARKER_DIFFERS`), or into the coordinator's file. It starts nothing; for a job's question `next` is
   `limen continue <id> '<task>'`, the task built from the question, the source and the quote; null otherwise.
6. The limit (Change 6): `maxOpenDecisions` in `LIMITS` (`src/project/limits.ts`), optional, an integer of at least 1,
   default 2 (`MAX_OPEN_DECISIONS`). `holdOpenDecisions` (`src/owner/questions.ts`) is a `view.hold` fact of a worker
   spawn beside `holdJobSlots`: `MAX_OPEN_DECISIONS` (exit 1, `next` `limen status`) while that many decisions are open;
   requests do not count. `checkNoUnlandedWork` (`src/job/spawning.ts`) passes the work of a `needs-decision` job whose
   ticket (`record.ticket`, the task's `Ticket:` path) differs from the spawn's ticket; `Work` carries `ticket`.
7. The wake (Change 7): `src/job/wake-text.ts` adds `Question: Q-007 (decision)` after the role (and the verdict); the
   lead line reads `… is needs-decision …`. `hook/wake.ts` → `completionToast`: `limen: <label> is needs-decision;
   question Q-007 (<id>)`. `limen show <id>` prints a `question:` section (`src/job/listing.ts`, `src/job/view.ts`) with
   the block and `Asked at <time>; open.` or the answer.
8. `limen status` (Change 8), `src/project/summary.ts` + `questionLines`: `Open questions (N):`, per question the T-21
   line `waiting for owner since <YYYY-MM-DD>: <question> (Q-NNN)`, a line with its kind and who asked it, then its
   parts, each wrapped within 100 characters. "Needs a decision (N):" is now "Failed or stopped with unlanded commits
   (N):", and a `needs-decision` job is left out of it. Review round 1 (ticket `## Decisions` (8) 3): `wrapped`
   (`src/owner/questions.ts`) cuts a word longer than the line (a URL, a path) and goes on in the next line at the
   continuation indent, never inside a letter of two UTF-16 units, so every line of `limen status` is at most 100
   characters; the block `ask` prints and `limen show` stay as they were.
9. Alerts (Change 9), `seat/alerts.ts`: the event `escalation` (kind `question` in `EVENTS`); `escalationAlerts` rings
   once per open question asked at least `wakeGraceMs(root)` ago, its subject the job id or the coordinator's Q-NNN,
   from the records the run read and `.limen/questions/`.
10. `next` of the owner-file refusals (Change 10), `src/owner/request.ts` → `ownerRequest`: `MODULE_OFF`
    (`src/project/modules.ts`), `OWNER_FILES` and `TEST_LINE_CAP` (`src/job/landing.ts`), `LIMITS_FIELD` and
    `LIMITS_UNREADABLE` (`src/project/limits.ts`), `ROUTE_MISSING` of an unreadable file and of a gap
    (`src/project/routes.ts`; `COORDINATOR_ROUTE` keeps null) name `limen ask --kind request --need … --without …
    --question …` from their own words.
11. Texts (Change 11): `templates/worker.md` (both sentences end with `limen ask --kind decision` and the end of the
    turn); `templates/manual.md` (the Recovery line and its `removed by R-068` go; three sentences under "Questions for
    the owner": put a question with `limen ask`, a worker that asks ends `needs-decision`, answer with `limen answer` and
    a quote or leave it to the owner; the list stays); `templates/registers/owner.md` ("Decisions" goes; one sentence on
    the language of `limen ask` parts, see Deviations 5). Context references rewritten with
    `node --test test/rewrite-references.ts`. Docs: `docs/jobs.md` (the state, the field, the limit, the recovery row),
    `docs/commands.md` (generated lines, a section "Questions for the owner", status, spawn, land), `docs/setup.md`
    (`maxOpenDecisions`, the `next` of the refusals), `docs/seat/README.md` (`escalation`).
12. Tests (Change 12): `test/cli/ask.test.ts` (14: success of each kind, numbering, a worker end to end through the fake
    engine's new `limen <JSON words>` word, and each refusal with the shared snapshot), `test/cli/answer.test.ts` (11:
    success for a job and for the coordinator, each refusal, a quote only in the checkout refused), and new or changed
    tests of the record, the wake text, the toast, status, show, spawn, limits, alerts, registry, help, modules, routes,
    land refusals, continue, group, keeper, GitHub and the context message; `test/s3-finish-wake.test.ts` expects
    `maxOpenDecisions` in the list of the limits file's fields (the fix after the gate, ticket `## Decisions` (7)).
    Review round 1: `test/cli/ask.test.ts` "T-05: once a worker's limen ask has returned, its wrapper ends the engine,
    the job ends needs-decision, and its next tool call never runs" (since review round 2 "T-05: once a worker's limen
    ask has returned, the job ends needs-decision while its next call is pending": its script ends with `block`, and the
    `write after-ask.md` word and the check that `after-ask.md` does not exist, which could not fail, went, ticket
    `## Decisions` (9) 2); `test/job/finalize.test.ts` "T-05: a done end of a
    worker whose question is recorded after the finisher's first read of the record ends needs-decision" (the scope's
    `memory.peak` is a FIFO, so the finisher waits between its first read and its transition while the test records the
    question); `test/cli/status.test.ts` "T-10: every line of an open question in limen status is at most 100
    characters, a word of 150 characters cut across lines". The fake engine's `limen` word (`test/fake-engine.mjs`) is
    now a bash tool call that runs the CLI between the call's start and end, its result the CLI's output, so the wrapper
    sees the call return as it does on a real engine.
    Review round 2 (ticket `## Decisions` (9) 1): `test/cli/ask.test.ts` "T-05: a worker's job ends needs-decision when
    its limen ask's end reaches the wrapper in one write with the start of a call that never returns", whose script is
    `join`, the ask, then `idle`; the two tests of the wrapper's end share their checks (`endAfterAsk`: the end, the
    ask's line, the question, the wrapper's `question Q-001 asked; TERM sent to process group` log line, the engine's
    `sigterm`). The fake engine's new word `join` holds the next tool call's end and writes it in one write with the next
    line it prints, so the wrapper reads both events in one chunk; `emit` writes through `process.stdout.write`, the
    same bytes `console.log` wrote.

## Proof

Review round 2's fixes (ticket `## Decisions` (9)), run from the repository root on 2026-12-04, at HEAD `184d8d4d`
with the change in the working tree; the full gate is the main session's (D-161 (a)):

- AC-1: `node --test --test-concurrency=4 test/cli/ask.test.ts test/cli/answer.test.ts test/job/record.test.ts
  test/job/wake-text.test.ts test/hook/wake.test.ts` → exit 0, tests 157, pass 157, fail 0 (one more than round 1:
  the test of (9) 1).
- AC-2: `node --test --test-concurrency=4 test/cli/status.test.ts test/cli/show.test.ts test/cli/spawn.test.ts
  test/project/limits.test.ts test/seat/alerts.test.ts test/registry.test.ts test/help.test.ts test/templates.test.ts`
  → exit 0, tests 288, pass 288, fail 0.
- The wrapper, the fake engine and the suites whose jobs end through the wrapper: `node --test --test-concurrency=4
  test/job/finalize.test.ts test/runtime/wrapper.test.ts test/fake-engine.test.ts test/structure.test.ts
  test/s3-finish-wake.test.ts test/s1-spawn.test.ts test/s4-steering.test.ts` → exit 0, tests 208, pass 208, fail 0.
- The two tests of the wrapper's end alone: `node --test --test-reporter=tap --test-name-pattern "T-05: (once a
  worker's limen ask has returned|a worker's job ends needs-decision when)" test/cli/ask.test.ts` → exit 0, tests 2,
  pass 2 (1.9 s and 1.8 s).
- `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings .` → exit 0 ("Checked 420 files … No fixes
  applied"); `npx biome check --error-on-warnings adrian-rebuild` → exit 0 ("Checked 42 files … No fixes applied");
  `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- The main session after these fixes (2026-12-05): `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/R-068.gate` → exit 0 (product tests 2876, pass 2876; `adrian-rebuild/tools` 722/722);
  `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-068.fails` → exit 0 (tests 100, pass
  75, fail 25; the same 22 files fail at `HEAD`, `test/cli/ask.test.ts` at load as before, `## Fails before`).

Review round 1's fixes (ticket `## Decisions` (8)), at the same HEAD:

- AC-1: `node --test --test-concurrency=4 test/cli/ask.test.ts test/cli/answer.test.ts test/job/record.test.ts
  test/job/wake-text.test.ts test/hook/wake.test.ts` → exit 0, tests 156, pass 156, fail 0.
- AC-2: `node --test --test-concurrency=4 test/cli/status.test.ts test/cli/show.test.ts test/cli/spawn.test.ts
  test/project/limits.test.ts test/seat/alerts.test.ts test/registry.test.ts test/help.test.ts test/templates.test.ts`
  → exit 0, tests 288, pass 288, fail 0.
- The files the fixes touch beyond AC-1 and AC-2 (the job's end, the wrapper, the fake engine, the scans, and the
  suites whose jobs run through the wrapper's ends): `node --test --test-concurrency=4 test/job/finalize.test.ts
  test/runtime/wrapper.test.ts test/fake-engine.test.ts test/structure.test.ts test/s3-finish-wake.test.ts
  test/s1-spawn.test.ts test/s4-steering.test.ts` → exit 0, tests 208, pass 208, fail 0.
- `npx tsc --noEmit` → exit 0; `npx biome check --error-on-warnings .` → exit 0 ("Checked 420 files … No fixes
  applied"); `npx biome check --error-on-warnings adrian-rebuild` → exit 0 ("Checked 42 files … No fixes applied");
  `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- The main session after these fixes: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-068.gate`
  → exit 0 (product tests 2875, pass 2875; `adrian-rebuild/tools` 722/722); `node adrian-rebuild/tools/fails-before.mjs
  --out node_modules/.rebuild-review/R-068.fails` → exit 0 (`## Fails before`); `node adrian-rebuild/tools/check.mjs` →
  exit 0 ("0 errors").

Before review round 1, at the same HEAD:

- AC-1 → exit 0, tests 155, pass 155, fail 0; AC-2 → exit 0, tests 287, pass 287, fail 0 (the commands above).
- Other touched files: `node --test --test-concurrency=4 test/cli/land-refusals.test.ts test/cli/continue.test.ts
  test/cli/group.test.ts test/cli/keeper.test.ts test/structure.test.ts test/outcome.test.ts test/job/job.test.ts
  test/picture/serve.test.ts test/job/finalize.test.ts test/final-line.test.ts test/parser.test.ts
  test/u11-live-activity.test.ts` → exit 0, tests 314, pass 314; `test/project/modules.test.ts`,
  `test/project/routes.test.ts`, `test/runtime/context-message.test.ts` passed in a run of 494 tests with AC-2's files
  (fail 0); `test/fake-engine.test.ts` → tests 28, pass 28; `test/cli/github.test.ts --test-name-pattern MODULE_OFF` →
  pass 1. The poll tests of `test/cli/github.test.ts` failed in a plain run under `/tmp` ("unsafe owner or permissions
  on /tmp"), the check of the poller's key path that `adrian-rebuild/tools/gate-env.mjs` gives a private `TMPDIR` for; I
  did not run them under that `TMPDIR`, and the gate runs them.
- The fix after the failed gate (ticket `## Decisions` (7)): the gate's run failed 1 of 2872 tests,
  `test/s3-finish-wake.test.ts` "stop, timeout and a stalled tool each end a job once and wake its session once; 80% of
  a timeout steers once", since its expected `limits:` line still listed "…, testLineCap or modules" while
  `LIMITS_FIELD`'s message now names `maxOpenDecisions` too. Only that expectation (`:173`) changed, to "…,
  testLineCap, maxOpenDecisions or modules"; `git grep -n 'testLineCap or modules' -- src test` finds no other place.
  `node --test test/s3-finish-wake.test.ts` → exit 0, tests 9, pass 9, fail 0.
- `npx tsc --noEmit` → exit 0.
- `npx biome check --error-on-warnings .` → exit 0 ("Checked 420 files … No fixes applied").
- `node adrian-rebuild/tools/check.mjs` → exit 0 ("0 errors").
- AC-6: `git grep -n -e 'removed by R-068' -e 'Needs a decision (' -e 'question to a plain file' -e 'exact question
  to a plain' -- src templates` → no match.
- AC-4: the main session's `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-068.gate` → exit
  1 first (1 of 2872, `test/s3-finish-wake.test.ts`, ticket `## Decisions` (7)), then after the fix → exit 0
  (`adrian-rebuild/tools` tests 722/722 among it).
- AC-3: the main session's `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-068.fails`
  → exit 0 (`## Fails before`).
- AC-5: the main session's `node adrian-rebuild/tools/check.mjs` after review round 1 (`review.md`, finding 1) → exit 0
  ("0 errors").

## Fails before

`node --test test/cli/ask.test.ts`, its first test written before the change (`limen ask: the coordinator's request is
Q-001, and its block is the output`), at HEAD without the change:

```text
  {"class":"usage","code":"UNKNOWN_COMMAND","next":"limen --help"}
  2 !== 0
      at TestContext.<anonymous> (file:///…/test/cli/ask.test.ts:29:9)
    code: 'ERR_ASSERTION', actual: 2, expected: 0, operator: 'strictEqual'
```

The same test passes after the change. Every test of `test/cli/ask.test.ts` and `test/cli/answer.test.ts` runs a
command that does not exist at HEAD.

The main session's run after review round 1's fixes, `node adrian-rebuild/tools/fails-before.mjs --out
node_modules/.rebuild-review/R-068.fails` → exit 0: the new and changed test files at `HEAD` (`184d8d4d`) in the gate's
environment, tests 100, pass 75, fail 25; all 22 files fail at `HEAD`:

- 20 files fail at load: `test/cli/answer.test.ts`, `test/cli/ask.test.ts`, `test/cli/continue.test.ts`,
  `test/cli/github.test.ts`, `test/cli/group.test.ts`, `test/cli/keeper.test.ts`, `test/cli/land-refusals.test.ts`,
  `test/cli/show.test.ts`, `test/cli/spawn.test.ts`, `test/cli/status.test.ts`, `test/help.test.ts`,
  `test/hook/wake.test.ts`, `test/job/finalize.test.ts`, `test/project/limits.test.ts`,
  `test/project/modules.test.ts`, `test/project/routes.test.ts`, `test/registry.test.ts`,
  `test/runtime/context-message.test.ts`, `test/s3-finish-wake.test.ts` and `test/seat/alerts.test.ts`: `Cannot find
  module` of the new `src/owner/request.ts` (16 of them through `test/plant.ts`, whose fixture helper `moduleRequest`
  this ticket adds; `land-refusals`, `spawn` and `routes` directly) or `src/owner/questions.ts` (`limits`). A load
  failure shows that these files need the change, not which of their assertions do; the runs of review round 1 below
  show the failing assertions of its three fixes.
- `test/job/record.test.ts`: "T-05: a record reads in state needs-decision with its question, and a record without
  one reads with none" (`:603`), "BAD_DATA: a question whose number has two digits gives a typed error that names the
  field" (`:612`), "writeMarker writes the answer of a finished record's question once, and the same answer again
  changes nothing" (`:619`), "MARKER_DIFFERS: writeMarker refuses another answer of an answered question, and the
  first one stays" (`:631`).
- `test/job/wake-text.test.ts`: "T-05: the wake of a worker that ended needs-decision names its question's number and
  kind, with no text of the question" (`:66`, `BAD_DATA` on the field `question` at `HEAD`).

Review round 1 (ticket `## Decisions` (8)): each test written first and run against the working tree before its fix
(at `HEAD` all three files fail at load, as above). Home paths are cut to `…`.

- Decision (8) 3, `node --test --test-reporter=tap --test-name-pattern "a word of 150 characters"
  test/cli/status.test.ts` → exit 1, tests 1, pass 0, fail 1: the URL stood whole in a line of 156 and one of 158
  characters:

  ```text
  +     '      https://example.com/aaaa…aaaa',            (156 characters)
  +     '      the source? (Q-001)',
  -     '      https://example.com/aaaa…aaaa',            (100 characters)
  -     '      aaaa…aaaa the source? (Q-001)',
  …
  +   [ '      https://example.com/aaaa…aaaa', '        https://example.com/aaaa…aaaa' ]
  -   []
  ```

- Decision (8) 2, `node --test --test-reporter=tap --test-name-pattern "recorded after the finisher"
  test/job/finalize.test.ts` → exit 1, tests 1, pass 0, fail 1: the question was in the record and the job ended
  `done`:

  ```text
  Expected values to be strictly deep-equal:
  + actual - expected
    [
      true,
  +   'done',
  -   'needs-decision',
      'Q-001',
      52428800
    ]
  ```

- Decision (8) 1, `node --test --test-reporter=tap --test-name-pattern "its wrapper ends the engine"
  test/cli/ask.test.ts`, with the fake engine's `limen` word already a tool call and the wrapper unchanged → exit 1,
  tests 1, pass 0, fail 1 after 121 s: the job stayed `running` after its ask, so the wait for its end ran out:

  ```text
  not ok 1 - T-05: once a worker's limen ask has returned, its wrapper ends the engine, the job ends needs-decision, and its next tool call never runs
    duration_ms: 121195.935494
    error: 'waiting for job 2026-12-04-asks-8ca293f1 failed within 120000 ms: spawnSync …/node ETIMEDOUT'
    stack: |-
      waitJob (file:///…/test/plant.ts:983:9)
      TestContext.<anonymous> (file:///…/test/cli/ask.test.ts:199:15)
  ```

Review round 2 (ticket `## Decisions` (9)), against the working tree with round 1's change, before its fix:

- Decision (9) 1, `node --test --test-reporter=tap --test-name-pattern "in one write" test/cli/ask.test.ts`, with the
  fake engine's `join` word written and the wrapper unchanged → exit 1, tests 1, pass 0, fail 1 after 121 s: the ask's
  end came in one chunk with `idle`'s start, the wrapper did not read the record, and the job stayed `running`:

  ```text
  not ok 1 - T-05: a worker's job ends needs-decision when its limen ask's end reaches the wrapper in one write with the start of a call that never returns
    duration_ms: 121252.915779
    error: 'waiting for job 2026-12-04-asks-f439fbef failed within 120000 ms: spawnSync …/node ETIMEDOUT'
    stack: |-
      waitJob (file:///…/test/plant.ts:983:9)
      endAfterAsk (file:///…/test/cli/ask.test.ts:199:14)
      TestContext.<anonymous> (file:///…/test/cli/ask.test.ts:236:7)
  ```

- Decision (9) 2 changes a test, not a mechanism: the round 1 test lost its `write after-ask.md` word and the check
  that could not fail; its other checks are the ones whose failure the round 1 run above shows, and the log line it
  checks now is the wrapper's own line for its TERM.

Each passes after its fix (`## Proof`).

## Deviations

1. The order of the job's end (Change 3, "the job ends in … `needs-decision` … through the one transition function;
   the wrapper then ends the session"), after review round 1 (ticket `## Decisions` (8) 1): `ask` writes only the
   question into the running record; the wrapper ends the engine once that call has returned, and the terminal
   transition to `needs-decision` is the wrapper's own end of the job (`finalizeJob`), not a write of `ask`. Why: the
   job's end counts the commits, reads the scope, ends the scope (A-029) and settles the tab; a terminal state written by
   `ask` would make that end a loser that does none of it, and `ask` runs inside the scope it would end, so it could not
   print its line. What remains of the deviation:
   - Between the ask's write and the wrapper's end (one read of the record after the call's end, then the TERM and its
     grace) the job is `running` with its question recorded, and `answer` refuses it with `JOB_NOT_FINISHED`; a run that
     fails or is stopped in that window keeps that state and the question, which stays open and answerable.
   - The wrapper reads the record after a tool call's end with no other call pending right after that end, in the order
     of the engine's events however they reach it in chunks (review round 2, `## Decisions` (9) 1). A call the model
     started in the same message as `limen ask` (Pi runs them at once, E-19) is pending at the ask's end, so the wrapper
     waits for it to end first. A call the model starts after the ask has returned does not hold the end back: the TERM
     ends it. Whether such a call does anything before the TERM depends on how long the model takes to start it against
     the wrapper's one read of the record; the tests show only that the job ends `needs-decision` while that call is
     pending (`block`, the model's next step that never comes, and `idle`, a call whose end never comes), not that it
     does nothing (review round 2, `## Decisions` (9) 2).
   - The read after another call's end can find a question that an `ask` started since has written and not yet
     returned from; that job ends `needs-decision` as well, and the TERM can end the `ask` before it prints its line.
     The read follows the end within milliseconds, while the `ask` starts a Node process first, so this needs a slow
     wrapper; a lock the `ask` held then is a gone owner's, which `src/lock.ts` takes over.
   - A worker that ends with `ask` leaves no `result` from a final message: the wrapper writes `result` only on an end it
     did not decide itself, as for an exhausted limit; the question is in the record, and the wake carries no text of
     the job's (A-008).
2. The domain module is two files: `src/owner/questions.ts` (the reads, the block, `limen status`'s lines, the limit)
   and `src/owner/question-changes.ts` (the two operations). The T-04 import scan of `test/structure.test.ts` refuses a
   read command (`status`, `show`) that reaches `transition` or `writeMarker`, and both need the block. The request
   builder is `src/owner/request.ts`, which imports only the parser, so the limits and modules modules gain no cycle.
3. "Its reason in words" (Change 2) has no flag of its own: `--rule` takes `path#anchor`, which is checked, or the reason
   in words. The flags of Change 2 and Decision (4) name only `--rule`.
4. Codes Change 2–5 left to the implementation: `QUESTION_PARTS` also names a part another shape has (an `--option` of a
   request, a `--rule` of a job); `ASK_KIND`, `ASK_NOT_WORKER` (a group member's job too), `QUESTION_ASKED`,
   `RULE_NOT_FOUND`, `BAD_QUESTION_ID` and `BAD_SOURCE` (usage), `QUESTION_NOT_FOUND`, `QUESTION_CLOSED`,
   `QUOTE_NOT_FOUND`, `SOURCE_NOT_FOUND`, `MAX_OPEN_DECISIONS`; `JOB_NOT_FINISHED` is reused.
5. `templates/registers/owner.md`'s first line gets one sentence: "The parts of your `limen ask` are for the owner, so
   write them in the owner's language too." Decision (1) (68.1 (b)) needs it, since the line before it sends text "a file
   will keep" to English. `LANGUAGE_RULE` of `test/runtime/context-message.test.ts` follows.
6. `TEST_LINE_CAP`'s `next` was the land's own call at HEAD, not null as the ticket's facts say; it is now the request
   for a higher cap, as Change 10 lists it, and the message keeps the coordinator's own step, to remove lines.
7. `limen status` heads the questions `Open questions (N):` and adds under the T-21 line one line of the kind and who
   asked; a `needs-decision` job's branch is shown there and under `Unlanded work`, not in the renamed section.
8. T-27 (1): "a ticket that changes a function with a debt suppression removes it in the same ticket". Review rounds 1
   and 2 change `runInternalJob` (`src/runtime/wrapper.ts`), whose two `biome-ignore` give "split pending" and "same
   split" as their reason, and keep them: splitting that function of about 320 lines is no part of Decisions (8) 1 or
   (9) 1, `## Stages` → conventions gives the suppressions to R-082 and R-083 as a ratchet, and R-108 and R-152 changed
   the same function and kept them (review round 2, finding 2: no change). Neither round adds a suppression; the new
   logic is in functions of their own (`askedQuestion` and `recordEvents` in the wrapper, `endState` in
   `src/job/finalize.ts`); round 2 changes in `runInternalJob` only the call of `askedQuestion` and the new field of
   `seen`.

## Unmeasured

- A real worker on the bridge that ends with `limen ask`, and a coordinator that answers from the sources or leaves the
  question to the owner: `unmeasured`, M-08 (owner touchpoints per landed ticket, by kind, R-076) and M-05.
- The coordinator writing the parts of its `limen ask` in the owner's language (68.1 (b)): `unmeasured`, M-05 (reply
  language equal to the owner's).

## Open points

- Review round 1 made the alternative that this point named before (a wrapper that ends the engine once the record
  holds a question) the mechanism; Deviation 1 lists what remains of the first reading.
- The wrapper reads the record at most once per batch of the engine's events, after a batch in which a tool call ended
  with none pending right after it, up to `toolCalls` (900) reads per job; a read that fails goes to the job's log through the event chain's `failLog`, as a
  failed write of an event does.
- R-073 turns the printed block into a chat entry; R-072 brings `decide --answers`; R-076 counts questions in `limen
  stats`; R-075 migrates `needs-adam` into request records.
- `review.md` round 1, finding 5 (guessed): `copiedText` (`src/project/published-copy.ts:379`, unchanged here and read
  the same way by `src/job/criteria.ts` at `HEAD`) follows a symlink, so a symlink landed on `main` that points outside
  the copy would make `answer`, `--rule` and the criteria read text outside the published tree.
