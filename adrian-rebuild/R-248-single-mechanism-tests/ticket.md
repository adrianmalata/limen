<!-- PL: Ticket R-248 (etap 9, ostatnia część R-083 według D-270): każdy wskazany test sprawdza jeden mechanizm, a każdy
plik testów, który ticket zmienia, otwiera się jedną linią o tym, co testuje. Dzieli testy, które łączą kilka mechanizmów
(published-copy, engine-run, runs, research-account, forecasting, fixed-text), zawęża test słowa „land” w budziku do tego,
co nazywa A-008, przenosi sprawdzenie linii `Result:` do testów jej modułu, poprawia nazwy z dwoma identyfikatorami
i usuwa listę `MANY_IDENTIFIERS`. Zmienia tylko `test/`. Stan: napisany 16.12 przy `92767a73`; 17.12 w nocy Decyzje
3–5 (bez `fails-before`, poprawki rund 2 i 3 po recenzji), zamknięty. -->

# R-248 Each named test checks one mechanism, and the named test files open with one line
Vision: V-9

## Problem

- T-29 (`taste.md`): "(2) … at most one identifier per test, because the scans of T-28 read it. (3) One test, one
  mechanism; tests that combine several mechanisms are split. … (5) A file opens with one line on what it tests instead
  of a thesis paragraph (A-085)." T-18: one word for one thing.
- D-270, quoted from `plan.md`: (1) "R-248 (S) the single-test splits and the named files' opening lines, after R-228
  and R-084"; "Each part's `ticket.md` names the notes of `## Tickets` that §7 maps to it (its N1–N9)". (2) (a)
  "T-29 (5), one opening line, binds the files the notes name and every file a part writes or moves, with no scan".
  (3) "Its technical choices §4 1–8 stand as recommended"; open point "6 a split's proof is that each half names one
  path and fails alone when its mechanism breaks".
- `evidence/inventories/R-083.md` §7, row R-248: "`project/published-copy.test.ts:447`, `research/engine-run.test.ts:260`,
  `research/runs.test.ts:177`, `seat/research-account.test.ts:1236`, `job/wake-text.test.ts:624` + F8 from
  `cli/show.test.ts:857-877`, `integrations/github-doctor.test.ts:160`, `job/finalize.test.ts:315,340`, openings of
  `job/spawning`, `cli/ticket`, `cli/answer`, `bin/limen-group-fixture`; identifier list to zero | N5, N7, N8 (rest), N9".
- The notes this ticket takes (the inventory's §0.2, verbatim in `plan.md` → `## Tickets`):
  - N5 (R-051 OP 7): "the F8 test in `test/cli/show.test.ts` also checks the wake header's `Result:` line, whose
    module's tests live in `test/job/wake-text.test.ts`; R-083 moves that check to its subject's file."
  - N6, the openings part: "the opening comments of `test/job/spawning.test.ts` …, `test/cli/group.test.ts` … and
    `test/cli/ticket.test.ts` … run past T-29 (5)'s 'A file opens with one line on what it tests'".
  - N7: the test "BAD_DATA: copiedText refuses a folder or a FIFO at the path, which is no regular file" "checks the
    folder first and stops at its failure, so a fails-before run shows the folder case alone; R-083 splits it in two
    (T-29 (3)). `test/cli/answer.test.ts` opens with a five-line comment …; R-083 gives it one opening line"; the test
    "no completion wake sends a job to landing or carries its final message or its task, whatever its state" "refuses
    any word `land` in the wake (`/\bland/i`), which holds only because its jobs name no branch, while since R-185 a
    done writing job's wake states land's condition (`Land of job <id>: conditions met`); R-083 makes it check what
    A-008 names (the sentence 'Then land the work at the verified commit.', the final message and the task) rather than
    every word `land`."
  - N8 (rest): the splits of "a run whose engine runs past its route's timeout fails, kind timeout, after the 80 % steer
    with the researcher's text", "an end file of another run, one whose state and failure do not agree, and one with a
    reset time and no quota is no end" and "run with no hand-off exits 0 and says nothing, and run with words exits 2";
    "A test name and two comments still call a team's job 'a team's coordinator' (T-18): the doc comment of `groupOf`
    and the test 'finalizeJob of a team's coordinator writes a line …' (`test/job/finalize.test.ts` line 315, `:340`) …;
    R-083 says 'team job' there".
  - N9 (R-222): "the opening comment of `test/bin/limen-group-fixture.test.ts` runs to three lines since R-222; T-29 (5)
    asks for one line on what the file tests."
  - R-146's note: "the unit test of the forecast's generator (`test/job/forecasting.test.ts`) asserts three properties
    in one comparison: the same sequence for one seed, every value in [0, 1), and another sequence for another seed;
    R-248 splits it".
  - R-220's note: "the first R-220 test of `test/s8-groups.test.ts` checks both the file the spawn writes and the hook's
    delivery after a compaction, and the worker's and the final round's R-220 tests read the compaction the first one
    fills, so one failure fails all three; R-248 splits them so each sets up its own run and checks one mechanism."
  - R-239's note (review round 1 note 5; D-092): "two tests still assert several refusals in one test (T-29 (3)):
    spawn's 'each spawn refusal exits with its class's code, names its cause and its own code, and leaves the snapshot
    identical' (`test/cli/spawn.test.ts`; the role, the engine's install, two extension checks and the bridge check)
    and 'Pi teams keep common and private selections…' (`test/cli/group.test.ts`, the `GROUP_EXTENSIONS` refusal inside
    a whole run); each code has its own `CODE:` test since R-239, so the split leaves one mechanism per test."
  - R-228's note: "the release-line test of `test/integrations/github-doctor.test.ts` named '…asks to repair one to a
    file others may write' makes the FIX from a folder at 0777 above a file at 0644; its name says so."
- At `92767a73`:
  - Done by earlier parts, nothing left here: N8's github-doctor walk (R-228 Change 5: the test sets `LIMEN_ROOT_TOP`,
    `test/integrations/github-doctor.test.ts:166-168`); N8's `QUALITY_ROLE_TASK` split (R-241:
    `test/cli/spawn.test.ts:381`, `:397`); N8's `u11` comment and `inlineText` (R-083); N6's `test/cli/group.test.ts`
    opening (R-244) and `test/cli/show.test.ts`'s (R-084, one line).
  - `test/project/published-copy.test.ts:447` (the folder and the FIFO in one `refusals` call);
    `test/research/engine-run.test.ts:261` (kind `timeout`, then the steer's count and text);
    `test/research/runs.test.ts:177` (four refused end files and an accepted quota end);
    `test/seat/research-account.test.ts:1283` (exit 0 with no hand-off, then `BAD_ARGUMENT` exit 2);
    `test/job/forecasting.test.ts:89` (three properties in one `deepEqual`).
  - `test/hook/fixed-text.test.ts:282` (its own group run; checks `task.md` and `fixed.md` as the spawn wrote them and
    `viewedAlone` after the compaction), and the `describe` at `:300`, whose `before` makes one group run that its two
    tests read (`:319`: `task.md`, the round lines and `viewedAlone`; `:335`: the final round's `fixed.md`).
  - `test/job/wake-text.test.ts:624-636` (`/\bland/i`, `:632`); `test/cli/show.test.ts:852-871` (the `Result:` line of
    `completionWake` beside `show --result`'s refusal).
  - `test/job/finalize.test.ts:315` (doc of the group fixture) and `:340` (test name): "a team's coordinator".
  - `test/integrations/github-doctor.test.ts:450`: "…asks to repair one to a file others may write".
  - `test/structure.test.ts:3315-3330` `MANY_IDENTIFIERS`, 10 names (`test/cli/decide.test.ts` 3,
    `test/cli/spawn.test.ts` 1, `test/job/spawning.test.ts` 1, `test/registry.test.ts` 4, `test/seat/deploy.test.ts`
    1); its comment: "The list may only shrink, and R-248 ends it."
  - Opening comments over one line in the files this ticket writes: `published-copy` 5, `engine-run` 3, `runs` 2,
    `research-account` 5, `wake-text` 6, `github-doctor` 3, `finalize` 7, `forecasting` 3, `decide` 5, `deploy` 2,
    `spawning` 6, `ticket` 10 (one line of 173 columns), `answer` 5, `limen-group-fixture` 3 (lines before the
    first `import`).

## Change

1. **Splits (T-29 (3)).** Each test below becomes one test per mechanism, each with its own fixture: the folder and
   the FIFO of `copiedText`; the research run's `timeout` end and its one 80 % steer; each refused end file of
   `readEnd` and its accepted quota end; `research run` with no hand-off and with words (`BAD_ARGUMENT`); the seeded
   generator's same values for one seed, its range and its other values for another seed; spawn's table of refusals
   and the `GROUP_EXTENSIONS` check inside a group's whole run (R-239's note), whose codes have their own `CODE:` tests,
   leave those tests, which keep one mechanism each.
2. **R-220's tests (Decision 1).** In `test/hook/fixed-text.test.ts` each test checks one mechanism, either the fixed
   text a spawn writes (`fixed.md` and the head of `task.md`) or its delivery after a compaction (`viewedAlone`), for
   the team's job, the worker and the final round; they read one compaction group's run made by a `before`, and no
   test reads state another test made.
3. **The wake's check of A-008 (N7).** The test of `test/job/wake-text.test.ts:624` refuses the sentence "Then land the
   work at the verified commit.", the job's final message and its task, not every word `land`, and its done job is a
   writing job whose wake states land's condition (R-185), so the test shows the narrower check passes there.
4. **The `Result:` line (N5).** `completionWake`'s `Result:` line for a result with a second name gets its own test in
   `test/job/wake-text.test.ts`; the test of `test/cli/show.test.ts:852` keeps only `show --result`'s refusal.
5. **Names (T-18, T-29 (2)).** "a team's coordinator" becomes "a team job" in `test/job/finalize.test.ts`; the test of
   `test/integrations/github-doctor.test.ts:450` names the folder others may write above the file; each of the 10
   names of `MANY_IDENTIFIERS` holds at most one identifier (a source moves into a comment above the test, a literal id
   becomes words), and the list and its comment go: the test asserts that no test name holds more than one.
6. **Openings (T-29 (5), D-270 (2) (a)).** Every test file this change writes opens with one comment line, at most 120
   columns, on what it tests; the longer text it held goes, or moves to the comment of the test it explains.

## Out of scope

- Any change in `src/`, `hook/`, `bin/` or `seat/`.
- The waiting in tests and the plant's helpers (R-246); the success tests of the registry commands (R-247); the
  openings of test files this change does not write (D-270 (2) (a): no scan).

## Acceptance

- AC-1: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-2: `node --test test/project/published-copy.test.ts test/research/engine-run.test.ts test/research/runs.test.ts test/seat/research-account.test.ts test/job/forecasting.test.ts` → exit 0.
- AC-3: `node --test test/cli/group.test.ts test/hook/fixed-text.test.ts test/job/wake-text.test.ts test/cli/show.test.ts test/job/finalize.test.ts test/integrations/github-doctor.test.ts` → exit 0.
- AC-4: `node --test test/cli/decide.test.ts test/cli/spawn.test.ts test/seat/deploy.test.ts test/job/spawning.test.ts test/cli/ticket.test.ts test/cli/answer.test.ts test/bin/limen-group-fixture.test.ts` → exit 0.
- AC-5: `git grep -n -e 'MANY_IDENTIFIERS' -e 'bland/i' -e "team's coordinator" -- test` → exit 1.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings test` → exit 0.
- AC-8 (judgment): each split half names one path and checks one mechanism (T-29 (3), D-270 (3) open point 6), and
  together the halves assert what the old test asserted; the wake test of Change 3 would fail under the old
  `/\bland/i` check; every file the change writes opens with one line on what it tests (T-29 (5)); no renamed test
  lost an assertion.

## Migration

None: only tests change.

## Risk

- The splits add about six fixtures and one research run of 3 s; the gate grows by seconds. Change 2 keeps one group
  run for its tests, so it adds none.
- A renamed `CODE:` test must keep its code at the head of its name, or a scan of T-28 loses its test.

## Rollback

`git revert $(git log --format=%H --grep='^R-248:' adrian-rebuild --)`.

## Decisions

1. (2026-12-16, settled by `limen-rebuild-125` under D-183) R-220's note asks that each test "sets up its own run";
   D-270 (3) adopted the inventory's §4 item 7, under which "a story stays one test file at its subject with a
   `before` setup and no test reading another's state", the form R-244 gave these tests. A group run with a compaction
   is the slowest fixture of the file, so the tests read one run of a `before`; what the note asks, that one failure no
   longer fails all three, holds when each test checks one mechanism and reads no state another test made.
2. (2026-12-16, settled by `limen-rebuild-125` under D-183, as R-239 Decision 1) The change touches no mechanism of
   `src/`, `hook/`, `seat/` or `bin/`: the split and renamed tests pass at HEAD by design. Protocol step 4's
   `fails-before.mjs` still runs; `outcome.md` → `## Fails before` records which new tests fail at HEAD (the identifier
   test, and the wake test of Change 3 under the old check) and names the rest as coverage.
3. (2026-12-17, settled by the night run of D-274 under D-183; corrects Decision 2's premise) `fails-before.mjs` copies
   every new and changed file of `test/` over HEAD (R-246's `## Fails before`; D-276 (4)), so in its copy the identifier
   test reads the renamed tests and the wake test its new check, and no test of this change of tests only fails there.
   The main session does not run it; the evidence that the new tests bite is the implementer's in-tree runs, which
   `outcome.md` records (the identifier test against the ten old names, the wake test under the old `/\bland/i` check,
   and each split's half failing alone).
4. (2026-12-17, the main session, review round 1, `review.md`) The findings to fix in round 2: (1) the race test of
   `test/job/spawning.test.ts` that this change renamed starts with `STATE_CHANGED: ` (T-29 (2); note 1); (2) the four
   refusals that "Pi teams keep common and private selections …" (`test/cli/group.test.ts`) still checks inside its
   whole run (the continuation whose parent's record differs, a review of `main`, the allowance and a team job's own
   continuation) leave it, as `GROUP_EXTENSIONS` did, since each has its own `CODE:` test that compares the snapshot
   (`GROUP_EXTENSIONS_PARENT`, `GROUP_REVIEW_BRANCH`, `GROUP_ALLOWANCE`, `GROUP_TEAM_JOB`); before it removes one, the
   round checks that its `CODE:` test asserts what the inline check asserted, and keeps the inline check otherwise
   (note 4).
5. (2026-12-17, settled by the night run of D-274 under D-183 and D-227 (3), Adrian's to overturn; review round 2,
   `review.md`) Round 2 removed the `GROUP_ALLOWANCE` check from the group's whole run, though its `CODE:` test fills
   the one slot with the worker alone, so the run's check after the worker, its continuation and a review (`f.resume(
   continuedId).status === 1`, "continuation uses the total launch allowance") was the only test that a team job's
   review and a worker's continuation each take a slot (a blocking finding after the two fix rounds). Round 3, by a
   fresh implementer, with the gate and a review: (1) that inline check returns to the run where it stood, with a
   comment that says why it stays; (2) `GROUP_EXTENSIONS`'s `CODE:` test (`test/cli/spawn.test.ts`) also checks the
   words "recorded team extensions", which round 1's removal of the inline check left unchecked (round 2 note 2).
   Why: Decision 4 (2) already said to keep a check whose `CODE:` test does not assert what it asserted, so the answer
   is predictable (D-186). (3) (round 3's implementer's `BLOCKED`, settled the same way) HEAD's run checked those words
   twice, for a worker's spawn (`test/cli/group.test.ts:2360`) and for a continuation (`:2370`, from
   `src/job/continuation.ts`), and round 1 removed both; so the continuation's `GROUP_EXTENSIONS` `CODE:` test
   (`test/cli/continue.test.ts`, about `:870`) checks the words too, with its own bite run. Rejected: the words of
   the spawn alone, which leaves the continuation's lost (AC-8); the inline check back in the run, against Change 1.
