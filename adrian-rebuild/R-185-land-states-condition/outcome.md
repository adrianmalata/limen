<!-- PL: Wynik R-185 (A-012, A-008, A-070; D-243 (3), (9), (16)), z 8.12. `limen land` nie pyta
już w terminalu: bez `ask`, `confirm` i `node:readline`, linie sprawdzeń idą do wyjścia od razu, `--yes` kończy się
kodem 2 z tym samym land w `next`, a `LAND_CANCELLED` i `BOARD_NOT_GENERATED` wypadły z wpisu land. Wake, toast,
powiadomienie Herdr i `limen show` podają warunek land liczony przez kod („conditions met” albo „blocked” z kodem), a
`outcome.md` zamykanego ticketu ma linie `Checks:`, `Verdict:` i `Rounds:`. Po bramce (Decyzja 5) zamknięcie sesji w
hooku czeka na wywołania Herdr, a po rundzie 1 recenzji (F1–F3) land ponowiony po scaleniu nie czyta warunków (obie
linie `unknown`), rekord, który się nie czyta, daje `Rounds: unknown` zamiast blokować zamknięcie ticketu, a timeout
wywołania Herdr zabija sygnałem SIGKILL. Stan: done; bramka 3552/3552,
`fails-before` 25 z 225 na HEAD, recenzja runda 2 PASS z trzema uwagami (otwarte punkty). -->

# R-185 outcome: Land asks nothing and states its condition

Drafted by the implementer on 2026-12-08 under D-161 (a): the tests of the ticket's scope and of the files whose code
the change touches, `npx tsc --noEmit`, `check.mjs` and Biome; the full gate (AC-12) and the review are the main
session's. `ticket.md` → Decisions (1)–(4) are followed as written; the points that needed an engineering choice are
under Deviations. Decision (5), the main session's failed gate, was fixed on the same day by a second implementer
(Done 9, Deviation 6), and Decision (6), review round 1's fixes F1–F3, by a third (Done 10–12, Deviations 1 and 6).

## Done

1. **No question (Change 2, A-012).** `src/job/landing.ts`: `landJob` takes no `ask`; `confirm`, `Ask`,
   `node:readline`, the `asked` buffer, `LAND_CANCELLED` and `LandRequest.yes` are gone, and the plan's unused `label`
   with them. The lines the question gathered (uncommitted files, the ticket check's warnings, the test-line cap) go
   to `out` as they come, as they did before without a terminal. The tests' injection point is `LandInjection`
   (`checked`, run after validate and before the land's lock, as `StopSteps` is for stop, D-029).
   `src/commands/land.ts` reads no `yes`. `src/registry.ts`: land's summary is T-19's "merge a finished job; refuses
   until its conditions hold"; `yes` is a `removed` part of its schema; `LAND_CANCELLED` and `BOARD_NOT_GENERATED` left
   its codes (`checkBoard`'s `BOARD_DIFFERS` always comes first, R-165 Open point 3), and its comment says so.
   `src/old-names.ts`: `land --yes` (R-185) with `next` built from the old words: the same land with its `--onto`,
   `--keep-open` and `--note`, or `limen land --help` when they do not parse.
2. **The condition the wake states (Change 3, A-012, A-008, D-243 (9)).** `src/job/land-conditions.ts`:
   `landReadingSync` became `branchLandSync(root, record)`: for a done job on a branch whose newest writing record is
   done and not landed, the land of that writing job at the branch's tip, each record read once, with `limen land
   <writer>` as its own call; a record that does not read gives its `BAD_DATA` as what blocks the land, and a git
   failure of class environment the same, so neither throws out of the hook. `src/job/wake-text.ts`: `wakeLand`,
   `doneWords` and the header line `Land of job <writer>: conditions met` or `Land of job <writer>: blocked (<CODE>);
   limen show <writer> prints why.`, after the criteria line, never the refusal's text. `hook/wake.ts`: `DONE_WORDS`
   is gone; the toast says `limen: <label> done; conditions met (<id>)`, `… done; blocked (<CODE>) (<id>)`, or `…
   done (<id>)` for a job with no land to state; the Herdr notification's title says the same and its body is `job <id>
   · branch <branch>`. The land is read once for a wake and its toast (`completionWake`'s new third argument).
   `src/job/listing.ts`, `src/job/view.ts`: `limen show` of a done job that is its branch's newest writing job prints a
   `land` block, `Land: conditions met`, or `Land: blocked: <message>` and `Next: <next>` (Decision (1)).
3. **The outcome lines (Change 4, A-070, D-243 (16)).** `landReading` now returns, when met, what it read
   (`LandEvidence`: the writing record's run at the tip, the newest review's PASS by job and commit); land holds it as
   before and passes it with the ticket's count of rounds (`ticketRounds`) to the close (a land run again after its
   merge: Done 10). `src/spec/ticket-outcome.ts`
   writes, after `Landed:`, `Checks: passed at <sha12> (<n> of <n>)` (or the run's outcome and Limen's reason, as a
   change only in `spec/` gives, or `none`), `Verdict: PASS at <sha12>, review <id>` (or `none; the change touches only
   spec/, which needs no review`) and `Rounds: <n>`, each through the width rule; `ticket done` and `drop` write none.
4. **The module's header (Change 5, T-30 (1)).** `src/job/land-conditions.ts` gives its reason and points to D-243's
   readings (2)–(8) instead of restating them.
5. **Decision (4).** The instruction of land's `REVIEW_FAILED` after a filed FAIL is `Address the blocking findings of
   review <id>.`, and so is `REVIEW_GIVEN`'s (`src/job/continuation.ts`); the unfiled `REVIEW_GIVEN` keeps `that limen
   show <id> --result prints`. `src/job/prior-findings.ts`'s header says so.
6. **The manual (Change 6, T-09).** `templates/manual.md`: step 5 spawns a reviewer for every change outside `spec/`,
   since land refuses one with no PASS at the commit it merges, and the skip judgment, the owner's appetite and the
   list of expensive failures go (with the Own work section's pointer to that list); step 6 says the wake states
   whether the land's conditions hold and that land refuses until they hold and names the unmet one and its mend, notes
   on a PASS need no repair, and a repaired commit goes through a fresh review, which its land needs; the source comment
   drops `removed by R-071 (A-012)` and names A-012 and A-013; Recovery undoes a bad land with a new ticket, since the
   hook on `main` refuses a reset and any commit no Limen command makes (its source comment adds T-22). The
   coordinator's message went from 32,020 to 31,610 bytes (≈8,005 to ≈7,903 tokens; budget 8,156); the reference was
   rewritten with `node --test test/rewrite-references.ts` (116/116) and read in `git diff`.
7. **Docs (Change 7).** `docs/commands.md`: the usage lines, the generated help section, the `REMOVED` `next` list,
   the land paragraph (no question, `--yes` removed, no `LAND_CANCELLED`, no land `BOARD_NOT_GENERATED`), the
   `REVIEW_FAILED` and `REVIEW_GIVEN` instructions, the outcome's lines, and `limen show`'s `land` block.
   `docs/jobs.md` names neither `--yes` nor the question; its wake paragraph gains the `Land of job` line and the
   toast's words.
8. **Tests.** See Proof. Changed for the cut flag: `test/cli/land.test.ts` (`JOB_NOT_EXACT` with `--keep-open`, the
   land run again with `--onto main`), `test/cli/land-refusals.test.ts` (`TARGET_NOT_CHECKED_OUT`, the success test's
   name), `test/parser.test.ts`, `test/final-line.test.ts`, `test/job/reference.test.ts` (its fixture command takes
   `--keep-open`), `test/help.test.ts`; for Decision (4): `test/job/land-conditions.test.ts`,
   `test/cli/continue.test.ts`.
9. **The gate's race (Decision (5)).** The cause, observed with a copy of `test/hook/wake.test.ts` in the temporary
   folder whose teardown printed what the fake Herdr held when the removal failed: in each failing run the one entry
   left in `herdr/` was `calls.jsonl`, written again after the removal had emptied the folder, and its one line was
   the hook's release of the coordinator's pane (`pane report-metadata pane-1 … --clear-title --clear-display-agent
   …`), which `session_shutdown` starts (`releaseHerdr`) and did not wait for. The test's teardown awaits the shutdown
   before it removes the folder (`hookProject`), so the write that outlived it was started by the shutdown itself; the
   git repository the A-012 tests plant under the folder makes the removal long enough for the fake's start (a new
   Node process) to land inside it, while the T-24 Herdr test, with the same shape and no repository, missed the
   window. The fix is in the code (Deviation 6): `hook/wake.ts` keeps one promise for each Herdr call still running
   (`herdrCalls`, settled and dropped by the call's own end, its exit or its 2 s timeout), and the shutdown returns
   `hookSettled()`, which settles once the registrations and those calls have. The A-012 tests and their assertions
   are unchanged: their teardown's awaited shutdown now covers the Herdr calls. A test of the mechanism joins
   `test/hook/wake.test.ts` ("once the hook's shutdown has settled, no Herdr call it started still runs, its release
   of the pane included"), beside the T-24 Herdr test, after the precedent of A-092's shutdown test (D-136); the
   file's header and `hookProject`'s comment name it.
10. **A land run again after its merge (Decision (6) F1, review note 1).** `src/job/landing.ts`: `closingAgain(root,
    features, reader, out)` reads no land condition, as the run again makes no check of the merge (D-096 (3) (c)), so
    `Checks:` and `Verdict:` say `UNKNOWN`'s words, and a change only in `spec/` is no longer misread at the tip after
    the merge, whose merge base is the tip itself. Its count of the ticket's rounds, when a failure of class
    environment stops it (a record that does not read, `BAD_DATA`, among them), gives `Rounds: unknown; a job record
    did not read when the land counted them` (`LandFacts.rounds` may be undefined, `src/spec/ticket-outcome.ts`) and
    puts the failure with its remedy beside the land's result (`out.diagnostic`: `land: the outcome of F001 says its
    rounds are unknown: <message>`), so no read for the outcome's lines stops the close of a land whose merge is
    written; any other error still propagates (T-01). The first run is unchanged: its conditions are the land's own
    checks and its count of rounds is read in validate, both before the merge. The run again's reading at the tip
    (`took`, `MergedLand`, its `landReading` call) is gone. `docs/commands.md`'s sentence on the outcome's lines says
    so. Tests: `test/cli/land.test.ts` replaces the two run-again tests (the reading at the merged tip, and the branch
    that moved past the merge, whose mechanism is gone) with "a land run again after its close failed reads no land
    condition: its outcome's checks and verdict are unknown, and its rounds counted" and "a land run again after its
    merge, beside a job record that does not read, closes its ticket and says the ticket's rounds are unknown";
    `test/spec/ticket-outcome.test.ts` gains "a land whose count of the ticket's rounds did not read says Rounds:
    unknown and why".
11. **The bound of the shutdown's wait (F2, review note 2).** `hook/wake.ts`: each Herdr call's `execFile` takes
    `killSignal: "SIGKILL"` beside its 2 s `timeout`. At the timeout Node destroys the child's pipes and sends that
    signal, which no child can ignore, so the call's callback fires and the shutdown's wait (`hookSettled`) ends within
    the call's 2 s; with SIGTERM, the default, a Herdr child that ignored it held the wait as long as it ran. The
    comment on `herdrCalls` says so. `test/plant.ts`: the fake Herdr's `hang` may be `"ignoring SIGTERM"`, a call that
    ignores SIGTERM and adds its pid to the fake's `pids`, which `herdrFake` returns. `test/hook/wake.test.ts`: "the
    hook's shutdown settles within its Herdr calls' bound and leaves none running, also when a Herdr call ignores
    SIGTERM", with a bound of 10 s for the test and about 2.1 s observed; it kills each call still running before it
    asserts, so a failing run's teardown, which awaits the shutdown again, does not wait on them.
12. **The header of `test/hook/wake.test.ts` (F3, review note 4)** wraps at 120 columns again and names the shutdown's
    bound for a Herdr call that ignores SIGTERM (R-185).

## Proof

After the change, from the repository root on 2026-12-08, each AC file alone (`node --test --test-timeout=180000
<file>`), after the last source edit:

- AC-1: `test/job/landing.test.ts` → exit 0; 3 tests, 3 pass, 0 fail.
- AC-2: `test/cli/land.test.ts` → exit 0; 40 tests, 40 pass, 0 fail.
- AC-3: `test/cli/land-refusals.test.ts` → exit 0; 39 tests, 39 pass, 0 fail.
- AC-4: `test/cli/old-names.test.ts` → exit 0; 44 tests, 44 pass, 0 fail.
- AC-5: `test/job/wake-text.test.ts` → exit 0; 33 tests, 33 pass, 0 fail.
- AC-6: `test/hook/wake.test.ts` → exit 0; 56 tests, 56 pass, 0 fail (57 since Decision (5); see below).
- AC-7: `test/cli/show.test.ts` → exit 0; 24 tests, 24 pass, 0 fail.
- AC-8: `test/spec/ticket-outcome.test.ts` → exit 0; 10 tests, 10 pass, 0 fail.
- AC-9: `test/help.test.ts` → exit 0; 15 tests, 15 pass, 0 fail; `test/templates.test.ts` → exit 0; 14 tests, 14
  pass, 0 fail.
- AC-10: `git grep -q -e LAND_CANCELLED -e 'next step: land it' -- src/job/landing.ts src/registry.ts hook/wake.ts
  templates/manual.md docs/commands.md` → exit 1.
- AC-13: `npx biome check --error-on-warnings src/job/landing.ts src/commands/land.ts src/registry.ts
  src/old-names.ts src/job/wake-text.ts hook/wake.ts src/job/listing.ts src/spec/ticket-outcome.ts
  src/job/land-conditions.ts` → exit 0 (9 files); the same over every changed `.ts` file (31) → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors"; `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0.
- `npx tsc --noEmit` → exit 0.
- The other tests whose code the change touches, in two runs with `--test-concurrency=4`: `test/s3-finish-wake.test.ts
  test/structure.test.ts test/job/filing.test.ts test/job/criteria-runs.test.ts test/job/job.test.ts
  test/job/land-conditions.test.ts` with the AC-5–AC-8 and AC-1 files → exit 0, 267/267, after the move of
  `repositoryOf`; `test/cli/continue.test.ts test/cli/spawn.test.ts test/job/spawning.test.ts test/registry.test.ts
  test/runtime/context-message.test.ts test/references.test.ts test/parser.test.ts test/final-line.test.ts
  test/job/reference.test.ts test/u3-turn-signal.test.ts test/u4-wake-claims.test.ts test/job/wake-delivery.test.ts
  test/cli/status.test.ts` with the AC-2–AC-4 and AC-9 files → exit 0, 578/578. An earlier run of most of them
  (688 tests) had 11 failures, each mended by an edit since: the two T-04 import scans of `test/structure.test.ts`
  (Deviation 3) and `test/s3-finish-wake.test.ts`'s first test, whose plant the eight after it share, so they failed
  on its leftover commits (Deviation 4); each of the 11 runs code the change touches (z. 17).
- `node --test test/rewrite-references.ts` → exit 0, 116/116.

Decision (5), from the repository root on 2026-12-08, after the last edit of `hook/wake.ts`:

- Before the fix, `node --test --test-name-pattern="A-012" test/hook/wake.test.ts` 30 times: 4 runs with a failure,
  each `ENOTEMPTY: directory not empty, rmdir '…/limen-wake-land-{met,blocked}-…/herdr'` in a test's teardown (3 in
  the met test, 1 in the blocked one). After it, the same command 40 times: 0 runs with a failure, 80 of 80 tests
  pass.
- `node --test test/hook/wake.test.ts` (AC-6) six times in a row: each exit 0; 57 tests, 57 pass, 0 fail.
- The same file in three copies at once, twice (a load nearer a gate run's): each of the six exit 0; 57 tests, 57
  pass, 0 fail.
- The other test files that load `hook/wake.ts`, with `--test-concurrency=4`: `test/fake-engine.test.ts
  test/cli/old-hosted.test.ts test/s3-finish-wake.test.ts test/s9-housekeeping.test.ts test/structure.test.ts
  test/cli/old-names.test.ts test/runtime/pi-api.test.ts` → exit 0; 232 tests, 232 pass, 0 fail.
- `npx tsc --noEmit` → exit 0. `npx biome check --error-on-warnings hook/wake.ts test/hook/wake.test.ts` → exit 0
  (2 files). `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors". `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0.

Review round 1 (Decision (6) F1–F3), from the repository root on 2026-12-08, after the last source edit, each file
alone (`node --test --test-timeout=180000 <file>`):

- AC-1: `test/job/landing.test.ts` → exit 0; 3 tests, 3 pass, 0 fail.
- AC-2: `test/cli/land.test.ts` → exit 0; 40 tests, 40 pass, 0 fail (two run-again tests replaced by two).
- AC-3: `test/cli/land-refusals.test.ts` → exit 0; 39 tests, 39 pass, 0 fail.
- AC-6: `test/hook/wake.test.ts` → exit 0; 58 tests, 58 pass, 0 fail.
- AC-8: `test/spec/ticket-outcome.test.ts` → exit 0; 11 tests, 11 pass, 0 fail.
- `test/integrations/herdr.test.ts` (the fake's `hang`) → exit 0; 15/15. `test/structure.test.ts` (the T-01 catch
  counts, the T-30 comment scan) → exit 0; 84/84. The seven files above together with `--test-concurrency=4` → exit 0;
  250 tests, 250 pass, 0 fail.
- The other files that load `hook/wake.ts`, `src/job/landing.ts`, `src/spec/ticket-outcome.ts` or the fake Herdr, each
  alone, each exit 0: `test/cli/abandon.test.ts` 26/26, `test/cli/old-hosted.test.ts` 4/4,
  `test/cli/old-names.test.ts` 44/44, `test/cli/stats.test.ts` 34/34, `test/cli/sweep.test.ts` 65/65,
  `test/cli/ticket.test.ts` 100/100, `test/fake-engine.test.ts` 28/28, `test/runtime/pi-api.test.ts` 55/55,
  `test/s3-finish-wake.test.ts` 9/9, `test/s9-housekeeping.test.ts` 8/8.
- F2's test, `node --test --test-timeout=180000 --test-name-pattern="also when a Herdr call ignores SIGTERM"
  test/hook/wake.test.ts`, three runs: each exit 0, 1 test, 1 pass, 2.08–2.10 s; `ps` found no fake Herdr process left.
- AC-10: the `git grep` → exit 1. AC-13: `npx biome check --error-on-warnings` over its nine files → exit 0; over the
  seven files round 1 changed (`src/job/landing.ts src/spec/ticket-outcome.ts hook/wake.ts test/hook/wake.test.ts
  test/cli/land.test.ts test/plant.ts test/spec/ticket-outcome.test.ts`) → exit 0. `npx tsc --noEmit` → exit 0.
  `node adrian-rebuild/tools/check.mjs` → exit 0, "0 errors". `npx biome check --error-on-warnings adrian-rebuild` →
  exit 0.

The main session's runs (D-161 (a)):

- AC-12, the first run after `DONE`: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-185.gate`
  → exit 1, 3548 of 3549 (the teardown race of `ticket.md` → Decisions (5)); after Decision (5)'s fix → exit 0,
  3550/3550, tools 800/800; after review round 1's fixes F1–F3 → exit 0, 3552/3552, tools 800/800.
- AC-11, after F1–F3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-185.fails
  test/cli/old-names.test.ts test/job/wake-text.test.ts test/hook/wake.test.ts test/cli/show.test.ts
  test/spec/ticket-outcome.test.ts test/help.test.ts test/cli/land.test.ts` → exit 0 ("… fail at HEAD (exit 1)");
  at `c9a2754f` with the new tests, 225 tests, 200 pass, 25 fail. In it F2's test fails at HEAD on `herdr.pids is not
  a function`, since HEAD's `test/plant.ts` has no `pids`; its mechanism failure is the implementer's run below
  (review round 2, note 1).
- After review round 2: `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings
  adrian-rebuild` → exit 0.

## Fails before

AC-11, the implementer's run on 2026-12-08 (the main session runs it again): `node
adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-185.fails test/cli/old-names.test.ts
test/job/wake-text.test.ts test/hook/wake.test.ts test/cli/show.test.ts test/spec/ticket-outcome.test.ts
test/help.test.ts` → exit 0 ("… fail at HEAD (exit 1)"); at `c9a2754f` with the new tests, 182 tests, 163 pass, 19
fail, each for the expected reason:

- `test/cli/old-names.test.ts`, `REMOVED: limen land <id> --yes exits 2, …`: each form exits 1 with `JOB_NOT_FOUND`
  and `next` `limen status --all` (the flag parses, and the job lookup refuses), where `REMOVED`, exit 2 and the same
  land without `--yes` are expected.
- `test/job/wake-text.test.ts`, four of the five land tests (met, a review's wake, blocked by `RUN_NOT_PASSED`,
  `BAD_DATA`): the wake holds no `Land of job` line; the fifth, of a job that is not done, expects none and passes at
  HEAD.
- `test/hook/wake.test.ts`: the plain done toast is `limen: finished done; next step: land it, or name the check that
  blocks landing (<id>)`, not `limen: finished done (<id>)`; the two A-012 tests get that toast, the Herdr title
  `limen: finished done; next step: land it` with the body `… · land it, or name the check that blocks landing`, and
  no `Land of job` line in the wake.
- `test/cli/show.test.ts`, both land tests: the detail has no `land` block (`[]`).
- `test/spec/ticket-outcome.test.ts`, the first four tests: the outcome has no `Checks:`, `Verdict:` or `Rounds:`
  line.
- `test/help.test.ts`, the four general-help goldens and `limen land --help`: the usage keeps `[--yes]` and the
  summary is "merge a done job onto this branch and close its ticket".

Decision (5)'s test, run on the working tree of the first draft before the edit of `hook/wake.ts`; at `HEAD` the
shutdown waits for no Herdr call either, so the main session's run of `fails-before.mjs`, whose list holds
`test/hook/wake.test.ts`, meets it among that file's failures: `node --test --test-name-pattern="once the hook's
shutdown has settled, no Herdr call" test/hook/wake.test.ts` → exit 1, three runs alike; 1 test, 0 pass, 1 fail, for
the expected reason, no release of the pane recorded when the shutdown settled:

```
✖ once the hook's shutdown has settled, no Herdr call it started still runs, its release of the pane included (566.401077ms)
  AssertionError [ERR_ASSERTION]: Expected values to be strictly equal:
      at TestContext.<anonymous> (file:///…/test/hook/wake.test.ts:661:9)
    actual: 0,
    expected: 1,
```

After the edit the same command passes, three runs alike (1 test, 1 pass).

Review round 1's tests (Decision (6)), each run before its fix on the working tree as the review found it: the two of
`test/cli/land.test.ts` in a copy of the tree in the temporary folder whose `src/job/landing.ts` and
`src/spec/ticket-outcome.ts` were rebuilt from `HEAD` and `node_modules/.rebuild-review/R-185.diff`, the others in the
checkout before the edit of `src/spec/ticket-outcome.ts` and of `hook/wake.ts`. By their code they fail at `HEAD` too
(not run here): `HEAD`'s outcome has no `Rounds:` line, and its shutdown waits for no Herdr call, so the calls that
ignore SIGTERM still run once it settles; `test/cli/land.test.ts` is not in AC-11's list.

- `node --test --test-timeout=180000 --test-name-pattern="a land run again after its (close failed reads no land
  condition|merge, beside a job record)" test/cli/land.test.ts` → exit 1; 2 tests, 0 pass, 2 fail, the first for the
  conditions read again, the second for the close that the record that does not read stopped:

```
✖ a land run again after its close failed reads no land condition: its outcome's checks and verdict are unknown, and its rounds counted (3311.232209ms)
  + actual - expected
    [
  +   'passed at 6a201d26113f (1 of 1)',
  +   'PASS at 6a201d26113f, review 2026-12-08-f001-the-demo-plant-has-review-r-fc754ad2',
  -   'unknown; the run of this land that merged read it, and it stopped before the close',
  -   'unknown; the run of this land that merged read it, and it stopped before the close',
      '1'
    ]
✖ a land run again after its merge, beside a job record that does not read, closes its ticket and says the ticket's rounds are unknown (3076.031184ms)
  AssertionError [ERR_ASSERTION]: …/repo/.limen/jobs/2026-12-08-damaged-0a1b2c3d/record.json: expected JSON, got "{ not json\n"; move the job folder …/repo/.limen/jobs/2026-12-08-damaged-0a1b2c3d out of .limen/, then run the command again
  {"class":"environment","code":"BAD_DATA","next":null}
  + actual - expected
    [
  +   false,
  +   false,
  +   '',
      true,
  -   true,
  -   'unknown; a job record did not read when the land counted them',
  -   true
    ]
```

- `node --test --test-name-pattern="did not read says Rounds" test/spec/ticket-outcome.test.ts` → exit 1; 1 test, 0
  pass, 1 fail: `actual: [ 'Rounds: undefined' ]`, `expected: [ 'Rounds: unknown; a job record did not read when the
  land counted them' ]`.
- `node --test --test-timeout=180000 --test-name-pattern="also when a Herdr call ignores SIGTERM"
  test/hook/wake.test.ts` → exit 1; 1 test, 0 pass, 1 fail, the shutdown unsettled after 10 s and three Herdr calls
  still running, which the test then killed (`ps` found none left):

```
✖ the hook's shutdown settles within its Herdr calls' bound and leaves none running, also when a Herdr call ignores SIGTERM (10102.33611ms)
  + actual - expected
    {
  +   running: [
  +     2197147,
  +     2197148,
  +     2197161
  +   ],
  +   settled: false
  -   running: [],
  -   settled: true
    }
```

After the fixes the same commands pass (Proof).

## Deviations

1. **The outcome of a land run again after its merge.** That run makes no check of the merge (D-096 (3) (c), R-184
   review note 5), and since review round 1 (Decision (6) F1) it reads no land condition either: `Checks:` and
   `Verdict:` say `unknown; the run of this land that merged read it, and it stopped before the close`, whatever the
   records say since. The first draft read the conditions again at the branch's tip while the merged commit held it,
   which misread a change only in `spec/` after the merge, whose merge base is the tip, and let a record of another job
   that does not read end the run again in `BAD_DATA` before its close. `Rounds:` is counted in both runs; in the run
   again a failure of class environment gives `Rounds: unknown` with its message beside the result (Done 10), while
   in the first run, whose conditions read every record of `.limen/jobs/` just before, it refuses before the merge, as
   in the first draft. Persisting the first run's reading in the record was rejected: `Land` holds only what a run
   again needs to go on (record.ts, R-103). The run again's `cleaned` step still reads every record for itself
   (`deleteLandedBranches` → `branchUses`, src/runtime/pruning.ts), so a record that does not read ends the land there,
   after its close is recorded, with `BAD_DATA`, exit 4 and the land in `next`, as it did before R-185 (Open point 4).
2. **A git failure in the wake's reading** (class environment, such as `GIT_FAILED`) is stated as what blocks the land,
   as a record that does not read is (`BAD_DATA`, the ticket's case): either would end a land with exit 4, and a throw
   in the hook would stop every wake of the sweep.
3. **`repositoryOf` moved from `src/job/criteria-runs.ts` to `src/job/job.ts`.** `limen show`, `status` and `board`
   reach `src/job/land-conditions.ts` now (through `src/job/listing.ts` and `src/job/wake-text.ts`), and through it and
   `src/job/prior-findings.ts` the runner module, its `writeCriteriaRun`, `src/runtime/reap.ts` and
   `src/runtime/pruning.ts`, which the T-04 scans of `test/structure.test.ts` refuse for a read command. The pure
   reading of a record's repository moves to `src/job/job.ts` beside `recordedBranch` (T-25 (2)); its importers
   (`criteria-runs.ts`, `filing.ts`, `prior-findings.ts`, `land-conditions.ts`, `test/plant.ts`) follow, and both scans
   pass with their lists unchanged.
4. **Files outside `## Change`:** besides the move above, `src/job/view.ts` (the human view's `land` field),
   `src/job/continuation.ts` and `src/job/prior-findings.ts` (Decision (4)), the tests above that used `--yes`, and
   `test/s3-finish-wake.test.ts`, whose check that a done wake does not send the job to landing read any word `land`;
   it now holds that the one line naming a land is the `Land of job` line (A-012).
5. **`limen show` prints the land block for the writing job only**; a review's show prints none, and the review's
   wake names the writing job's `limen show`, so a reader never meets a `Land:` line whose job it must guess.
6. **Decision (5)'s race was in the code, so it is fixed there** (`hook/wake.ts`, outside `## Change`, as Decision (5)
   allows). A wait in the A-012 tests alone could not be exact: the write came from the shutdown their teardown
   awaits, and only the hook knows which Herdr calls it started, so a test that waited for the release line could
   still meet an earlier call that started late. The product consequence: Pi's end of a coordinator's session, which
   awaits `session_shutdown` (E-22), now also waits for the Herdr calls the hook started, the release of the pane
   among them; a call of Herdr's CLI ends in milliseconds, and one that hangs ends at its 2 s timeout, by SIGKILL since
   review round 1 (Done 11), so even a child that ignores SIGTERM ends there, and the end of a session waits at most
   2 s more, and only in Herdr. In return no Herdr call outlives the session, which fixes the
   same latent race in the T-24 Herdr test (R-067), whose shape the A-012 tests copied. Nothing else of the hook
   changes: a call is still started without waiting, its failure is still advisory, and a session with no Herdr waits
   for nothing new.
7. **Review round 1's files and tests.** F2's fake that ignores SIGTERM is a mode of the shared fake Herdr in
   `test/plant.ts` (outside `## Change`, as `hook/wake.ts` is under Decision (5)), beside its `hang`, since every hook
   test starts Herdr through it. The run-again test "… whose branch moved since its merge, says its checks and verdict
   are unknown" is removed: its mechanism, the reading at the tip while the merged commit held it, is gone, and the
   new run-again test holds the `unknown` lines. The damaged-record test asserts the close, its record and the outcome's
   `Rounds:` line, not the land's exit code, which the `cleaned` step's own read decides (Deviation 1).

## Unmeasured

- Whether the coordinator lands on `conditions met` and stops on `blocked` without asking the owner: M-05 (same-task
  runs) and M-08 (owner touchpoints per landed ticket, T-40); seat step 7.5 checks a wake that states the condition.

## Open points

1. **Cost in the hook and in `limen show`** (Risk 1): a done job's wake build reads every record of `.limen/jobs/`
   once and asks git for the merge base and the change at the tip; the Herdr notification reads it once more, on the
   sweep that sends it; `limen show` of a done writing job does the same. Not measured here (no project of the seat's
   size on the laptop).
2. `docs/commands.md` → `ticket done`'s paragraph still says "`land` refuses the same before its merge" of the board's
   two states; for an older board written by hand land refuses with `BOARD_DIFFERS`, which comes first, not
   `BOARD_NOT_GENERATED`. Left, as the sentence is `ticket done`'s and the land paragraph says what land refuses.
3. `src/job/group-rounds.ts` still says "…land it" for groups (R-077, Out of scope); `test/job/wake-text.test.ts`'s
   test "no completion wake sends a job to landing …" reads any word `land`, and holds only because its jobs name no
   branch.
4. A land run again after its merge, beside a record of another job that does not read, now closes its ticket, and
   then ends in its `cleaned` step with `BAD_DATA` (exit 4, the land in `next`), since `deleteLandedBranches` reads
   every record to see which branches other jobs use, and its message lacks the folder's remedy that `countedRecord`
   adds. Left: F1 is the close's, the step is loud (T-01), and a run again after the folder is set aside cleans up.
