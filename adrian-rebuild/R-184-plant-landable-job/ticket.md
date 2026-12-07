<!-- PL: Ticket R-184 (D-243 (1)): testy `limen land` startują joby bez ticketu, bez przebiegu checków i bez recenzji,
więc gdy R-071 wprowadzi warunki land (PASS na czubku, przebieg zaliczony), każdy z nich zacznie padać. Zmiana: helper
w `test/plant.ts`, który dopisuje jobowi zaliczony przebieg przy jego czubku i rekord recenzenta z PASS dla tego
czubka, oraz testy land przeniesione na niego, bez zmiany zachowania Limena. Stan: aktywny od 7.12 wieczorem, tryb
delegated. -->

# R-184 A landable job in the test plant

## Problem

D-243 (1), quoted from `plan.md`: "R-184 (S) "A landable job in the test plant": a helper of `test/plant.ts` that writes
a passed run and a PASS reviewer at a job's tip, and the land tests moved onto it, with no change of behaviour". R-071
(after it) makes land refuse unless the newest reviewer record on the branch holds a PASS at the held tip and the
newest writing record's run at that tip passed (A-012's and A-013's Decisions, D-243 readings (2), (4) and (8)).

Facts at the commit before this ticket (`evidence/inventories/R-071.md` → 2, "Test fixture"):
1. The land tests spawn jobs whose tasks name no ticket (`test/cli/land.test.ts`; `spawnJob` in `test/plant.ts`), so
   their records hold no `criteriaRuns` and no reviewer exists on their branches. The land tests are
   `test/cli/land.test.ts` (29 tests), `test/cli/land-refusals.test.ts` (32 tests) and `test/job/landing.test.ts`; other
   tests that land: `test/cli/replay.test.ts`, `test/cli/sweep.test.ts`, `test/project/coverage-rule.test.ts` and
   `test/project/main-guard.test.ts`.
2. `test/plant.ts` already writes records by hand: `writeRecord` and `editRecord` (atomic, through the record module),
   and `reviewToFile`, a reviewer of the plant's ticket F001 that ended done with a verdict at the plant's HEAD, its
   record as its end writes it.
3. A run is `CriteriaRun` in `criteriaRuns` of the record (`src/job/record.ts`), outcomes `pending | passed | failed |
   not run`; a reviewer's record holds `candidate` and its branch (`src/job/unlanded.ts`), and `review` with `verdict`
   and `sha` (`src/job/verdict.ts`).

Rules: T-28 (a test plant that states what each test needs), T-38, T-31 (no wait in tests).

## Change

1. `test/plant.ts`: a helper, `landable(plant, id)` or of a name in the style of the file, that makes the finished job
   `id` landable under D-243's readings: the job's record gains a `passed` run at its branch's tip, with the results of
   its recorded criteria (none when it has none), written through `editRecord`; a reviewer job folder is written beside
   it, done, on the job's branch, its `candidate` the tip, its `review` a PASS at the tip whose answers are `met` for
   every Judgment ID of the job's criteria and for the fixed judgments, its start after the job's; the helper returns
   the reviewer's id. Its doc comment says which land conditions it satisfies and that nothing reads them before R-071.
2. `test/plant.test.ts`: the helper's records read through the record module, the run is `passed` at the tip, and
   `limen show <reviewer>` prints the PASS at that commit.
3. The tests of fact 1 that land a job call the helper before `limen land` where the land is expected to pass, and only
   there; a test of a refusal keeps its job as it is, unless the refusal it checks would then be preceded by R-071's,
   which the implementer leaves for R-071 and lists in `outcome.md`.

## Out of scope

- Any change of `src/` or `hook/`: land's conditions are R-071's, the terminal question R-185's.
- New land tests of the conditions: R-071.

## Acceptance

- AC-1: `node --test test/plant.test.ts` → exit 0.
- AC-2: `node --test test/cli/land.test.ts` → exit 0.
- AC-3: `node --test test/cli/land-refusals.test.ts` → exit 0.
- AC-4: `node --test test/job/landing.test.ts` → exit 0.
- AC-5: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-184.gate` → exit 0.
- AC-6: `npx biome check --error-on-warnings test/plant.ts test/plant.test.ts test/cli/land.test.ts
  test/cli/land-refusals.test.ts test/job/landing.test.ts` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-7: `git diff --quiet HEAD -- src hook seat bin templates docs` → exit 0.
- AC-8 (judgment): the helper's records are the shape Limen's own end writes, read through the record module, and each
  land test that calls it would land under D-243's readings.

## Migration

None: tests only.

## Risk

- A helper whose records differ from what Limen writes would make R-071's tests pass on a fiction; AC-8 and the
  `limen show` test guard it.

## Rollback

`git revert $(git log --format=%H --grep='^R-184:' adrian-rebuild)`.

## Decisions

- 2026-12-07 (`limen-rebuild-92`): no `fails-before` run, since the ticket changes no mechanism (protocol step 4: "For
  a change of mechanism"); the helper's own test is new and passes once the helper exists.
