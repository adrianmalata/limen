<!-- PL: Wynik R-184 (D-243 (1)), szkic implementera z 7.12. `test/plant.ts` ma helper `landable(p, id)`, który
dopisuje zakończonemu jobowi przebieg `passed` przy czubku jego gałęzi (przez `editRecord`) i zapisuje obok rekord
recenzenta z PASS dla tego czubka, z kryteriami, które czyta spawn recenzji Limena, i werdyktem z parsera Limena.
Testy land, które oczekują przejścia warunków land, wołają go przed `limen land`; testy odmów zostają bez zmian, a te,
które odmowa R-071 może poprzedzić, są wypisane dla R-071. Stan: gotowe; bramka sesji głównej zielona (3337/3337),
recenzja PASS w rundzie 1. -->

# R-184 outcome: a landable job in the test plant

Drafted by the implementer on 2026-12-07 (D-161 (a)), completed by the main session after its gate and review round 1. No `src/` or `hook/` file changed (AC-7).

## Done

1. **The helper (Change 1).** `test/plant.ts` → `landable(p, id)`, after `reviewToFile`, returns the reviewer's id.
   Its doc comment names the land conditions it satisfies under D-243's readings of A-012 and A-013 (the newest
   reviewer record on the branch holds a PASS at exactly the tip that answers every Judgment met; the job's run of its
   Checks and the gate at that tip passed) and says that land reads neither before R-071. It throws for a job that is
   not done or names no branch, and for a tip git cannot read.
   - `passedAt`: the job's record gains, through `editRecord`, a run at the branch's tip, `passed`, reason `null`, a
     runner whose scope `runScope()` names, and one result of exit 0 per recorded Check in the order of its ID's number,
     then `AC-gate` with the plant's `PLANT_GATE` for a job of a ticket; none for a job that recorded no criteria. A run
     Limen already wrote at the tip stays when it passed (a ticket's job in the plant has one, since `waitJob` waits for
     its run); a run at the tip that did not pass throws, since no review of that tip could start.
   - `writeReviewer`: the reviewer's criteria come from Limen's own `reviewCriteria` (`src/job/criteria.ts`), the
     function a `--review` spawn calls: the job's criteria with their ticket and commit, then `AC-tests`, and `AC-docs`
     when the job's change touches `docs/`; its run check passes, since the run is written first. The helper throws when
     the newest job on the branch is not `id`. The reply `PASS <tip12>` with `<ID>: met: the plant's landable job` for
     each asked judgment goes to the folder's `result` and through Limen's `reviewVerdict` into `review`. The record is
     `done`, role `reviewer`, on the job's branch, `candidate` and `base` the tip, on the job's route, with the
     transitions starting, running and done at one time after the job's start (so `startOrder` makes it the newest
     reviewer), `commits: []`, a label built by `jobLabel`, an id from `makeJobId`, a worktree path under the worktree
     root that no checkout holds (as after the daily prune), and, for a job of a ticket, the round `ticketRounds + 1`
     and the filing `dueFiling` writes (`pending`). The folder holds `task.md` and `log`, as `limen show` needs.
2. **The helper's tests (Change 2).** `test/plant.test.ts`, each on a fresh plant:
   - "landable: a done job of no ticket gains a passed run at its branch's tip with no result, read through the record
     module";
   - "landable: its reviewer is done on the job's branch, started after the job, with a PASS at the tip that answers
     every judgment met" (state, role, branch, candidate, base, criteria `[AC-tests]`, the whole `review`, the start
     order, no ticket, round or filing);
   - "landable: limen show of its reviewer prints the PASS at the job's tip" (`Verdict: PASS <tip12>` right below the
     `review:` heading);
   - "landable: a job of the plant's ticket whose branch moved after its end keeps Limen's run and gains one at the new
     tip with the gate's result";
   - "landable: the reviewer of a job of the plant's ticket asks its criteria and the fixed judgment, in round 1, with a
     pending filing".
3. **The land tests (Change 3).** `await landable(p, id)` stands right before `limen land` (or `landJob`) where the
   test expects the land to get past its conditions; where a test deletes the branch first (an older land's record),
   it stands before the deletion, and where it commits on the branch after the job's end, after that commit.
   - `test/cli/land.test.ts`: 32 of its 35 tests, `mergeLand` (now async) and `rejectedClose` included; not
     `JOB_NOT_EXACT` and the two `TICKETS_UNCOMMITTED` tests.
   - `test/cli/land-refusals.test.ts`: the land of a branch that changes only `docs/` (its reviewer asks `AC-docs` too),
     `MERGE_FAILED` (git's failure after the checks) and the fast-forward and merge test, for both of its jobs.
   - `test/job/landing.test.ts`: the `STATE_CHANGED` test of a commit after land's checks; not `LAND_CANCELLED`.
   - `test/cli/sweep.test.ts`: the three daily-retire tests that land a job.
   - `test/cli/replay.test.ts`: the land with the agents' held branch deleted; not the `HELD_COMMIT` refusal.
   - `test/project/main-guard.test.ts`: "T-22: limen land of a coordinator session passes the hook on main …".
   - `test/project/coverage-rule.test.ts`: unchanged; its `land` is a local `git merge`, no `limen land`.

## Fails before

None run, by the ticket's Decision (2026-12-07, `limen-rebuild-92`): the ticket changes no mechanism. At `HEAD` the
new tests of `test/plant.test.ts` fail only because `landable` is not exported, and the land tests pass with or
without the helper, since land reads neither record before R-071.

## Proof

From the repository root, on the final tree.

| Command | Exit | Tests |
|---|---|---|
| `node --test test/plant.test.ts` (AC-1) | 0 | 10 / 10 pass |
| `node --test test/cli/land.test.ts` (AC-2) | 0 | 35 / 35 pass |
| `node --test test/cli/land-refusals.test.ts` (AC-3) | 0 | 32 / 32 pass |
| `node --test test/job/landing.test.ts` (AC-4) | 0 | 2 / 2 pass |
| `node --test --test-concurrency=4 --test-timeout=180000 test/cli/replay.test.ts test/project/main-guard.test.ts test/cli/sweep.test.ts test/plant.test.ts test/structure.test.ts` | 0 | 204 / 204 pass |
| `npx tsc --noEmit` | 0 | — |
| `npx biome check --error-on-warnings test/plant.ts test/plant.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts test/job/landing.test.ts` and the three other changed test files (AC-6) | 0 | 8 files |
| `node adrian-rebuild/tools/check.mjs` (AC-6) | 0 | "0 errors" |
| `git diff --quiet HEAD -- src hook seat bin templates docs` (AC-7) | 0 | — |
| `npx biome check --error-on-warnings adrian-rebuild` | 0 | 44 files |

AC-5: the main session's `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-184.gate` → exit 0
(3337/3337 tests, tools 800/800). Review round 1: `PASS`, five notes (`review.md`).

AC-8 (judgment), as checked here: the reviewer's criteria, its parse and its filing come from Limen's own functions
(`reviewCriteria`, `reviewVerdict`, `dueFiling`), its label from `jobLabel` and its id from `makeJobId`; the run has
the fields and outcome `writeCriteriaRun` leaves, with a gate result whenever Limen would run the gate; every record is
read back through `readRecordSync` (`jobRecord`), whose validator refuses any other shape. Each land test that calls
the helper lands a done job whose newest record on the branch is the job (the helper throws otherwise), with a passed
run and a PASS at exactly the tip land holds.

## Deviations

1. **"Where the land is expected to pass" is read as "where the test expects land to get past its conditions".**
   Besides the lands that exit 0, the helper stands before lands that fail after land's checks: `HOOK_REJECTED`,
   `LOCK_TIMEOUT` of the ticket-lanes lock, the lost lock, the held worktree lock, `CHECKOUT_BEHIND` and the land run
   again of `STATE_CHANGED` (all through `rejectedClose` or a landable `ticketJob`), `MERGE_FAILED`, and the in-process
   `STATE_CHANGED` of `test/job/landing.test.ts`. R-071 refuses in land's validate, before each of these steps, so
   without the helper these tests would stop at R-071's refusal and no longer reach what they test. A test whose land
   ends in validate keeps its job: every refusal (exit 1 or 2) and `NO_PUBLISHED_COPY` (exit 4 in validate).
2. **The gate's result in the helper's run.** Change 1 says "with the results of its recorded criteria (none when it
   has none)". For a job of a ticket the run also holds `AC-gate`: a run Limen ends `passed` always holds the gate's
   result, since a gate that does not run adds a reason and makes the run `not run` (`outcomeOf`,
   `src/job/criteria-runs.ts`), and the gate is a fixed Check of every ticket (A-031 (6)). A job of no ticket gets no
   result, as the ticket says.
3. **A run Limen wrote stays.** For a ticket's job in the plant, Limen's own run at the tip has passed by the time
   `waitJob` returns; the helper keeps it and writes none, so the record is Limen's. A second run is added only at a
   tip that has none (a commit after the job's end), and a run at the tip that did not pass throws.
4. **No carried judgments.** The reviewer answers every asked judgment itself and records no `carried`, a shape a real
   review has when nothing carries over (R-177).

## Unmeasured

None: the change is tests only and touches no behaviour that `plan.md` → `## Measurement` measures.

## Open points

1. **Refusal tests left for R-071.** Each keeps its job, which is not landable under R-071; whether R-071's refusal
   precedes the refusal a test checks depends on where R-071 puts its conditions in land's validate:
   - certain: `LAND_CANCELLED` (`test/job/landing.test.ts`), whose question comes after every check of land (and
     which R-185 removes with the terminal question);
   - if R-071's conditions come before the refusal: `TICKETS_UNCOMMITTED` ×2 (`test/cli/land.test.ts`);
     `TARGET_NOT_CHECKED_OUT`, `ON_JOB_BRANCH`, `TARGET_STAGED`, `NOTHING_TO_LAND`, `UNCOMMITTED_OVERLAP`, `TICKET_NOT_ACTIVE`,
     `OUTCOME_EXISTS`, `BAD_NOTE`, `NOTE_WITHOUT_CLOSE`, `TICKET_CHECK_FAILED` ×4, `TEST_LINE_CAP` ×2,
     `NO_PUBLISHED_COPY`, `OWNER_FILES` ×4, `HELD_COMMIT`, `BRANCH_CHANGES_BOARD`, `BOARD_DIFFERS` ×2
     (`test/cli/land-refusals.test.ts`); `HELD_COMMIT` (`test/cli/replay.test.ts`);
   - not preceded, since they end before a job's branch can be read or test a condition R-071 keeps (state `done`):
     `JOB_NOT_EXACT`, `LAND_IN_GROUP`, `JOB_NOT_DONE`, `JOB_NO_BRANCH`, `JOB_NO_BASE`.
2. **A land run again after its merge.** Tests that land again after the `merged` step (through `rejectedClose`, the
   records an older land, `limen ticket done` or the migration marked, and the merged commit Git no longer holds) have
   the helper's records at the tip of the first land. "A land run again keeps the job's branch that holds a commit
   outside the target" commits on the branch after the merge, so its run again holds a tip with no run and no PASS;
   whether R-071 checks its conditions in a land run again after `merged` is R-071's.
3. **The job's worktree with an untracked file.** "limen land: a done job lands, and its worktree that holds an
   untracked file stays …" calls the helper and lands as before; D-243 (1) settles that the clean tree is the target
   checkout, so the test lands under R-071 as it stands (review round 1, note 3).
4. **A spec-only change.** The helper writes `passed` for a ticket's job whose change touches only `spec/`, where
   Limen's run would be `not run` with the reason `the change touches only spec/`; no land test has such a job, and
   R-071 reads that case (D-224).
