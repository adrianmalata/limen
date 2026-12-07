<!-- PL: Ticket R-071 (A-012 i A-013, high; D-243 (2)): `limen land` scala gotowego joba bez czytania werdyktu
recenzji, przebiegu checków i odpowiedzi na Judgments, więc nic w kodzie nie broni gałęzi po FAIL ani commita, którego
nikt nie zrecenzował. Zmiana: jeden moduł warunków land z rekordów (najnowsza recenzja na gałęzi to PASS na
trzymanym czubku, przebieg przy czubku zaliczony, każdy Judgment `met`, wyjątek zmiany tylko w `spec/`, joby bez
ticketu), czytany w validate land, z odmowami nazywającymi następny krok; ticket zamykany z pola `ticket` rekordu.
Runda 1 recenzji dodała poprawki (ścieżki w odmowach przez `shownField`, recenzja bez werdyktu odmawia także przy
zmianie tylko w `spec/`, spawn recenzji przyjmuje ten sam przebieg co land). Stan: done 7.12, tryb delegated. -->

# R-071 `limen land` passes only on code-checked conditions

## Problem

A-012 (high), its Decision, quoted from `audit.md`: "G3. No human gate at land. `limen land` passes only when
code-checked conditions hold: state `done`, clean tree, ticket check, test-line cap, PASS on the exact tip (A-013),
every `Check` passed and every `Judgment` `met` on that tip (A-031), round limit (A-015); otherwise it refuses with an
actionable reason. The coordinator calls land."

A-013 (high), its Decision: "G4. V1: … unreadable or missing = no verdict, land refuses. V2: review is required for land
for every job whose diff touches anything outside `spec/`; `spec/`-only changes need none. V3: land accepts only a PASS
on exactly the tip being merged; a new commit after PASS needs a new review. The coordinator cannot override a FAIL."
Its Direction: land should "refuse unless the last verdict for that branch is `PASS` at exactly the tip being merged".

A-031's Decision: "(4) a missing ID = `not met`; `unknown` blocks like `not met`"; "(7) land verifies that the results
are for exactly the tip being merged, and a new commit reruns them"; "(8) A refusal names the ID, command, exit code,
output tail and the next command."

D-224 (2) and (3), quoted from `plan.md`: "the land of a `spec/`-only change needs no `met` on the ticket's Judgments, an
exception R-071 writes beside A-012's "every Judgment met" (T-34 (2), A-013 V2)"; "the project gate (`AC-gate`, A-031
(6)) does not run when a job's change against its base touches only `spec/`; the record says "AC-gate not run: the
change touches only spec/", a rule in R-159's runner and R-071's land conditions". D-230: R-071's note of D-224 "reads
the change from the merge base of the tip and `main` (R-157 Decision (6)) … since the record's `base` would let a
continuation land its parent's code unreviewed (G4)". D-152 (Adrian's): "a commit after the PASS that touches only
`spec/` (the filed review) needs no new review (A-013 V2)".

D-243 (2), and its readings (1)–(9) and (16), quoted from `plan.md`: "R-071 (M) "`limen land` passes only on
code-checked conditions", after R-184: one module of land's conditions over the records (T-25), read by land's
validate"; "(1) the clean tree is the target checkout, as today, since land merges the held tip, never the worktree's
files; (2) the verdict that counts is the newest reviewer record on the branch by `startOrder` (A-013's Direction), and
a newest review with no verdict refuses (V1); (3) a commit after the PASS whose change against the PASS's candidate
touches only `spec/` needs no new review, by D-152 (Adrian's) and A-013 V2, while the run at the new tip must pass
(A-031 (7)); (4) every Judgment ID of the landed job's recorded criteria has `met` in the PASS's answers, asked or
carried (T-06), compared by ID; (5) a run `not run` whose only reason is "AC-gate not run: the change touches only
spec/" and whose other results passed counts as passed for land (D-224 (3)), with the runner's meaning unchanged; (6)
land reads neither the round count nor escalations: spawn and continue enforce the limit where a round starts (T-10),
so no PASS past it exists, and a job that meets every condition lands, which is what A-012 asks (T-40) …; (7) a job
with no recorded ticket, those before a0.6.0 among them, lands on a PASS at its tip and, if its record holds runs, a
passed run at it (A-013 V2 and V3 hold for it, and no run can exist for it), and closes no ticket (`limen ticket done`
closes one); (8) the run read is the newest writing record's on the branch, as `requirePassedRun` reads it, and must be
at the held tip; (9) the condition a wake states is the records' (verdict, run, Judgments, the spec-only exception) …
Land's tickets come from the record's `ticket` (the note of R-067), with a test that a title naming another ticket
closes only the job's own."

The notes of `## Tickets` for R-071 that D-243 leaves here: a job done before a0.6.0 (D-243 (7)); the spec-only land
(D-224); land reading a job's tickets from the record's `ticket` (the note of R-067). The others are R-185's, R-187's and
R-188's (D-243).

Facts at `d982cc3a` (`evidence/inventories/R-071.md` → 2):
1. Land's checks (`mergeChecks`, `src/job/landing.ts`): `JOB_NOT_DONE`, the target and the staged and overlapping files,
   `NOTHING_TO_LAND`, held commits, owner files, the branch's board, the target's board, `checkLandGates` (the ticket
   check and the test-line cap), and `closingTickets`, each on the branch's tip held once as a fact (T-38); no review,
   run or Judgment is read.
2. A review's verdict: `review` in a reviewer's record (`src/job/record.ts`; shape in `src/job/verdict.ts`: `verdict`,
   `sha`, `answers`, …), its `candidate` set at spawn and carried into a continued reviewer (R-177); a reviewer's record
   holds its candidate's branch (`src/job/unlanded.ts`); records order by `startOrder`. A PASS requires every asked ID
   `met` (`verdict.ts`); asked IDs are the criteria less the carried ones (`src/job/carry-over.ts`), and carried `met`s
   join the answers.
3. Runs: `criteriaRuns` of a writing job's record, outcomes `pending | passed | failed | not run`; a reason makes a run
   `not run` (`src/job/criteria-runs.ts`), and the spec-only reason is `ONLY_SPEC`, decided by the private
   `touchesOnlySpec` from the merge base of the tip and `refs/heads/main`. `requirePassedRun` (`src/job/criteria.ts`)
   reads the newest writing record on a branch (`newestOnBranch`) and passes a record with no ticket.
4. A job's tickets for the close: `closingTickets` → `jobFeatures` (`src/job/job.ts`) and `featuresOf`, which read the
   label, id, task and subjects; since R-067 a label carries the ticket's title, so a title naming another ticket adds
   that number.
5. The land tests: `test/cli/land.test.ts`, `test/cli/land-refusals.test.ts`, `test/job/landing.test.ts`; R-184 gave the
   plant `landable(plant, id)` (`test/plant.ts`), which writes a passed run and a PASS reviewer at a job's tip, and
   called it before every land a test expects to pass its conditions; its `outcome.md` → Open points 1 lists the
   refusal tests whose jobs are not landable, which R-071's refusal may now precede.

Rules: z. 1, z. 14, z. 21, z. 34, T-06, T-25 (1) (one module), T-34 (2), T-38, T-40, A-031 (8) (a refusal names the
ID, the command, the exit code, the output tail and the next command).

## Change

1. Tests first, failing at the commit before this ticket:
   - `test/job/land-conditions.test.ts` (new): the module over planted records: met with a PASS reviewer at the tip and
     a passed run at it; refused with no reviewer on the branch while the change from the merge base touches a path
     outside `spec/` (`NO_REVIEW`), with the newest review a FAIL though an older one passed (`REVIEW_FAILED`), with the
     newest review holding no verdict (`NO_VERDICT`), with a PASS at an older commit when the change since touches a
     path outside `spec/` (`REVIEW_NOT_AT_TIP`), and met when it touches only `spec/` (D-243 (3)); refused when the
     newest writing record's run at the tip is `failed`, `pending`, missing or `not run` for another reason
     (`RUN_NOT_PASSED`, naming the failed ID, its command, exit code and output tail, A-031 (8)), and met when it is
     `not run` only for `ONLY_SPEC` with the other results passed; refused when a Judgment ID of the job's criteria has
     no `met` (`JUDGMENT_NOT_MET`, naming it); met for a change only in `spec/` with no review and no Judgment answered
     (D-224 (2), T-34 (2)); a job with no recorded ticket met on a PASS at its tip with no run, refused with none, on
     planted records of its own, since R-184's helper writes a run for such a job (R-184 review note 1).
   - `test/cli/land-refusals.test.ts`: each new code through `limen land`, exit 1, nothing written, `next` the step that
     mends it (a review of the tip, a continue of the job), and a snapshot of the refusal's lines.
   - `test/cli/land.test.ts`: a land of a survey's notes only in `spec/` passes with no review (T-34 (2)'s Check); a job
     whose title names another ticket closes only its own ticket (the note of R-067); a job with no recorded ticket
     closes none.
2. `src/job/land-conditions.ts` (new): the one module of land's record conditions (T-25 (1)): given the project, the
   branch and the held tip, it reads the records once (through the view of land's validate, so a record changed before
   the land's lock ends it in STATE_CHANGED, T-38) and returns "met" or the first unmet condition with its code, its
   reason in words and its `next`; it exports the reading the wake will state (R-185), sync for the hook.
3. The spec-only rule: `touchesOnlySpec` and the reason `ONLY_SPEC` move from `src/job/criteria-runs.ts` to one place
   both the runner and the module read (R-157's outcome), the change always from the merge base of the tip and `main`
   (D-230).
4. `src/job/landing.ts`: `mergeChecks` calls the module after `NOTHING_TO_LAND` and before the owner files, on the held
   tip, so like land's other merge checks it runs only while the record holds no `merged` step (D-096 (3) (c)), and a
   land run again after its merge goes on without it (R-184 review note 5); `closingTickets` takes the job's ticket from the record's `ticket` only (D-243 (7)); `src/registry.ts`: land's
   refusals gain the new codes, each with its comment and test (T-28).
5. `docs/commands.md`, the paragraph of `limen land`: its conditions, as code now checks them.

## Out of scope

- The terminal question and `--yes`, the wake's words, the outcome lines and the manual's land sentences: R-185.
- `limen stop --done`: R-186. The merge's compare-and-swap, the board of a land that closes nothing and the ticket
  commands inside a job: R-187. The gate's tools: R-188.
- A `next` that names a review uses today's spawn form; R-181 changes it with spawn's other callers.

## Acceptance

- AC-1: `node --test test/job/land-conditions.test.ts` → exit 0.
- AC-2: `node --test test/cli/land.test.ts` → exit 0.
- AC-3: `node --test test/cli/land-refusals.test.ts` → exit 0.
- AC-4: `node --test test/job/landing.test.ts` → exit 0.
- AC-5: `node --test test/job/criteria-runs.test.ts` → exit 0.
- AC-6: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-071.fails
  test/job/land-conditions.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts` → exit 0; its run in
  `outcome.md` → `## Fails before`.
- AC-7: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-071.gate` → exit 0.
- AC-8: `npx biome check --error-on-warnings src/job/land-conditions.ts src/job/landing.ts src/job/criteria-runs.ts
  src/registry.ts test/job/land-conditions.test.ts test/cli/land.test.ts test/cli/land-refusals.test.ts` → exit 0;
  `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-9 (judgment): land decides from records and Git alone, never from a model's text; the coordinator cannot land a
  change outside `spec/` without a PASS at the tip it merges; every refusal names what is unmet and the next step.
- AC-10 (review round 1): `node --test test/cli/spawn.test.ts` → exit 0; `npx biome check --error-on-warnings
  src/job/criteria.ts test/cli/spawn.test.ts` → exit 0.

## Migration

None: land reads fields earlier tickets added; a job with no recorded ticket follows D-243 (7). Seat step 7.5 tries a
route with one refusal.

## Risk

- A job on the seat finished before a0.6.0 with unlanded work and no review now needs one before it lands (D-243 (7));
  the refusal's `next` names the review.
- A check that cannot read a record ends in BAD_DATA with the folder's remedy, as the round count does.

## Rollback

`git revert $(git log --format=%H --grep='^R-071:' adrian-rebuild)`.

## Decisions

- 2026-12-07: D-243 settles the inventory's open points 1–9 and 16 (quoted in `## Problem`); the codes' names are
  the implementer's within T-18's form, each with a test.
- 2026-12-07, review round 1 (`review.md`; settled by `limen-rebuild-93` under D-183 and D-186, none turning on what
  only Adrian knows or values), the fixes a fresh implementer makes, each new or changed test failing before its fix:
  (1) Finding 1 (blocking): every path a job chose that this module's refusals name goes through `shownField`
  (`src/job/landing.ts`), as OWNER_FILES's do (R-054 Decision 5, z. 16): NO_REVIEW's and REVIEW_NOT_AT_TIP's path
  outside `spec/`; a test in `test/cli/land-refusals.test.ts` with such a path holding a newline, as the OWNER_FILES
  test has, the refusal's lines unchanged by it.
  (2) Note 2, a change only in `spec/` with a newest review: the newest review on the branch governs whatever the
  change, as Deviation 2 already reads for a FAIL (A-013: "the coordinator cannot override a FAIL"; D-243 (2): "a
  newest review with no verdict refuses (V1)"): a FAIL refuses; a review that has not ended refuses NO_VERDICT with the
  land again in `next`, since a land before its end skips the FAIL it may give; one that ended with no verdict refuses
  NO_VERDICT with the review of the tip in `next`. With no review, or with a PASS at any commit, a change only in
  `spec/` needs nothing more (A-013 V2, D-224 (2), D-243 (3)). So that the review of the tip such a refusal names can
  start for a job of a ticket, whose run at a tip that changes only `spec/` is `not run` for `ONLY_SPEC`, the review
  spawn's run check (`requirePassedRun`, `src/job/criteria.ts`) accepts the run land accepts, by one predicate both
  read (D-243 (5), T-25 (2)); a test in `test/cli/spawn.test.ts` that a review spawn of such a job at its tip starts,
  and tests of the module for the three refusals of a change only in `spec/`. Rejected: leaving a change only in
  `spec/` blind to a review with no verdict (a land while a review runs skips its FAIL); refusing without the spawn's
  change (its `next` would be refused by CRITERIA_NOT_RUN, a dead end, as REVIEW_FAILED's review of a moved tip would
  be for such a job).
  (3) Note 3 (T-25 (2)): the module imports `repositoryOf` from `src/job/criteria-runs.ts` instead of a copy; one
  function builds a failed run's lines (each failed ID with its command, end and tail) and its continuation's
  instruction, called by `requirePassedRun` and by the land's RUN_NOT_PASSED.
  (4) Note 4: a review record with no `candidate` is named as one at no recorded commit, never with an empty SHA; a
  test of the module.
  (5) Note 5: `docs/jobs.md` → Reviews' opening sentence and the Land bullet say that land outside `spec/` needs a PASS
  at the tip it merges (pointing to the conditions in `docs/commands.md`) and closes the ticket the job's record names;
  `node --test test/help.test.ts` → exit 0. The manual's land sentences stay R-185's.
  (6) Note 6: rejected, no change (`review.md`).
