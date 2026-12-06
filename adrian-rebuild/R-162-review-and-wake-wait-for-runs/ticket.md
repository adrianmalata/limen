<!-- PL: Ticket R-162 (A-031 (7), (8), A-059, D-121, D-219): spawn recenzji odmawia, dopóki przebiegi Limena (R-159) dla
kandydata nie przejdą, a wake joba czeka, dopóki przebieg trwa, i dostaje linię `Criteria at <sha12>: …` z goldenem;
recenzent dostaje w steerze 80 % „i osądy”, a zdanie o pełnych checkach znika z `templates/reviewer.md` (T-09).
Stan: napisany 4.12 przez `limen-rebuild-79` z inwentarza R-159 (§6–§7, punkty 16–17, 23, 26) i z kodu R-064 przy
`18d53216`; pola przebiegów są z `ticket.md` R-159 (jeszcze niezbudowane), więc noc sprawdza fakty po R-159.
Noc 5/6.12 sprawdziła je przy `660866b2` (fakty 11–14: miejsca i dodatki R-159) i ticket jest `active`. -->

# R-162 The review and the wake wait for Limen's runs: the review spawn refused until they pass, the wake held while they run

## Problem

Sources:
- A-031 (fix), quoted: "(7) Checks run automatically when a job reaches `done`, once per tip; review can be spawned
  only after they pass; a failed check run counts as a round (A-015); land verifies that the results are for exactly
  the tip being merged, and a new commit reruns them. (8) A refusal names the ID, command, exit code, output tail and
  the next command."
- A-059 (fix), quoted: "The 80 % steer: worker \"commit your work now; Limen runs the checks\", reviewer \"write the
  verdict and the judgments now\"."
- D-121: a wake's header and the steer's texts say only what is true at the commit; D-092's note on R-159, R-064 and
  R-069 (`## Tickets` → notes): "each of these tickets adds its line to the header, with a golden, when it adds the
  field".
- D-219 (2), quoted: "A new ticket R-162 (M, `delegated`, `night`, after R-159 and R-064, `planned`): the review spawn
  refused until the runs at its candidate pass (A-031 (7), (8)), the wake held while a run is pending and its header
  line with a golden (D-092's note), the reviewer's \"and the judgments\" steer (A-059), `templates/reviewer.md:9` out
  (T-09)."
- T-09: a sentence of a prompt leaves once code guarantees what it asks. T-25: one implementation of one thing. T-18:
  one name per thing (R-159 Decision 8 keeps R-122's word "check runs" off this feature).

What R-159 builds, which this ticket reads (R-159 `ticket.md` → Decisions 2, 7, 8, 9, 11; not yet at `18d53216`, so
the session that starts R-162 checks each against R-159's code first):
1. The record's `criteriaRuns`: one entry per tip, `{ tip, startedAt, endedAt, outcome: "pending" | "passed" |
   "failed" | "not run", reason, results: [{ id, command, exit, signal, timedOut, ms, tail, cut }] }`; `AC-gate` is
   the project gate's ID (Decision 8). A timeout counts as failed (Decision 7).
2. A run is due only when a job whose record holds a `ticket` and whose role writes ends `done`, at its tip; the
   terminal `set` writes the tip's entry as `pending` in the same write as `done` (Decision 2). The sweep restarts a
   `pending` run whose runner is gone once, then records "not run" (Decision 9). So a `pending` entry always ends.
3. `deadlineSteerText` takes the record, and a writing role whose record holds a `ticket` gets "Limen runs the checks"
   (Decision 11).
4. `limen show <id>` prints, per tip, `criteria at <sha12>: <outcome>`, then each ID's exit, time and tail (Decision 10).

Facts at `18d53216` (R-064's code):
5. A review spawn reads the record of the job it reviews through `reviewCriteria` (`src/job/criteria.ts:82-98`),
   which finds it with `newestOnBranch` (`src/job/unlanded.ts:188-197`: the newest record, not a review's, whose own
   branch is the review's `--branch`); `taskCriteria` holds that read in validate (`src/job/spawning.ts`, the
   `reviewer` branch, T-38), so every refusal there comes before any write. `baseCommit` is the review's candidate.
   A GitHub PR review's branch is named by no Limen record (`src/integrations/github-claims.ts:288-293`); a group
   review must be of a team's branch (`GROUP_REVIEW_BRANCH`, `src/job/spawning.ts:545`).
6. The wake's header is `header` in `src/job/wake-text.ts:102-131` (role, then `verdictLine`, failure, limit stop,
   commits, undelivered steers, result); its text comes only from the record and Limen's counts (`:1-4`). The
   verdict's line is one function for the wake and `limen show` (`verdictLine`, `:85-95`).
7. The completion wake is due when `completionEligible` holds (`hook/wake.ts:564-567`): terminal, routable, not
   `owedWake`, and only this session's claim; `owedWake` is the precedent of a record field that holds a wake. The hook
   watches the jobs folder and sweeps on a timer, so a later record write is seen (inventory §7).
8. `DEADLINE_ASKS` (`src/runtime/wrapper.ts:70-78`): the reviewer's text is "write your verdict now."; its test
   (`test/runtime/wrapper.test.ts`) pins the four texts.
9. `templates/reviewer.md:9`: "Run the checks most likely to fail on this diff, because a suite that passes without
   exercising the change is no evidence. Run the full checks once at most, because they are slow and add little to the
   focused ones."
10. `docs/jobs.md:51`: "A review's verdict and the check results are not in the header while no record holds them."

Checked by the night run of 2026-12-05/06 at `660866b2`, after R-159 (`80af0033`) and R-160: facts 1–10 hold, at these
places and with these additions:
11. `CriteriaRun` (`src/job/record.ts:239`) is fact 1's shape plus `runner` (`{ unit, starts, at }`) and an optional
    `copiedFrom`, the parent whose run at the same tip a continuation took, since a run with results is final for its
    tip; `RUN_OUTCOMES` is `src/job/record.ts:209`; the record's field is `criteriaRuns` (`:397`).
12. `deadlineSteerText(record, minutes)` (`src/runtime/wrapper.ts:90`) gives a writing role on a ticket `CHECKS_ASK`,
    "commit your work now; Limen runs the checks." (`:70`), and every other role its `DEADLINE_ASKS` text (`:76`), the
    reviewer's still "write your verdict now."; R-160 added `deadlineSteer` (the steer's time) beside it.
13. `reviewCriteria` is `src/job/criteria.ts:118`, `newestOnBranch` `src/job/unlanded.ts:190`, `taskCriteria`
    `src/job/spawning.ts:663`, `GROUP_REVIEW_BRANCH`'s refusal `src/job/spawning.ts:581`; `verdictLine` and `header`
    are `src/job/wake-text.ts:85` and `:103`; `completionEligible` is `hook/wake.ts:579`–`:581`; fact 10's sentence is
    on `docs/jobs.md:52`.
14. `limen show`'s per-tip line is `criteria at <sha12>: <outcome>[: <reason>]` (`src/job/listing.ts:245`–`:256`), and
    the runner's own line `criteria at <sha12> of job <id>: …` (`src/job/criteria-runs.ts:220`); Change 2's one
    function for the wake's and `limen show`'s line replaces the first.

## Change

1. The review spawn's validate (`taskCriteria`'s reviewer branch in `src/job/spawning.ts`, from the record
   `reviewCriteria` reads, T-25) refuses when the reviewed job's record holds a `ticket` and its `criteriaRuns` has no
   `passed` entry for exactly the candidate (`baseCommit`) (Decisions 1–3):
   - `CRITERIA_FAILED`: the entry for the candidate is `failed`; the message names each failed ID with its command,
     exit code (or its signal, or "timed out after <m> min") and the tail as the record holds it, cut marked (A-031
     (8)); `next` `limen continue <id> "<what to fix>"`.
   - `CRITERIA_PENDING`: the entry is `pending`; `next` is the same spawn command (`again`), to run once the run ends.
   - `CRITERIA_NOT_RUN`: no entry for the candidate (a commit after `done`, a job that ended `failed` or `stopped`, or
     one that ended before R-159), or one whose outcome is `not run`, with its reason; `next` `limen show <id>`.
   No refusal when no record names the branch (a GitHub PR review) or the reviewed record holds no `ticket`. The three
   codes join SPAWN's `refuses` in `src/registry.ts`.
2. The wake: `completionEligible` (`hook/wake.ts`) also requires that the record's entry for its tip is not `pending`,
   as `owedWake` holds a wake (Decision 4). `header` (`src/job/wake-text.ts`) adds, after the verdict's line, one line
   for the newest run: `Criteria at <sha12>: passed (<n> of <n>)`, `Criteria at <sha12>: failed (<p> of <n> passed;
   failed <ID>, <ID>)` or `Criteria at <sha12>: not run (<reason>)`, IDs and counts only, never a tail (A-008); one
   function gives this line to the wake and to `limen show`'s per-tip line of R-159 (Decision 5).
3. The 80 % steer (`src/runtime/wrapper.ts`): a reviewer whose record holds criteria gets "write your verdict and the
   judgments now."; the judge and every other role keep their texts (Decision 6).
4. `templates/reviewer.md:9`: the sentence "Run the full checks once at most, because they are slow and add little to
   the focused ones." leaves (T-09); the sentence on the checks most likely to fail stays. T-09's budget test stays
   green or records the change.
5. `docs/jobs.md`: the sentence of `:51` names the `Criteria at` line, and the section on reviews names the three
   refusals in one sentence each.
6. Tests first, each failing at the ticket's base: the three refusals and the two cases with none in
   `test/cli/spawn.test.ts` (a plant job whose record holds runs, written through the record's writer); the held and
   released wake in `test/hook/wake.test.ts`; the header's golden for each outcome in `test/job/wake-text.test.ts`; the
   steer's texts in `test/runtime/wrapper.test.ts`; the registry's codes in `test/registry.test.ts`.

## Out of scope

- The runner, `criteriaRuns`, `gateCommand` and `limen show`'s run lines: R-159.
- A failed run counted as a round: R-069. Land's check that the runs are for exactly the tip it merges: R-071.
- The worker's "Limen runs the checks": R-159 (Decision 11 there).

## Acceptance

- AC-1: `node --test test/cli/spawn.test.ts test/hook/wake.test.ts test/job/wake-text.test.ts` → exit 0.
- AC-2: `node --test test/runtime/wrapper.test.ts test/registry.test.ts test/templates.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-162.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-162.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): a review of a ticket's job starts only when the runs at its candidate passed, and each refusal
  names what A-031 (8) asks; the wake of a job with a pending run waits until the run ends and then says its outcome in
  IDs and counts only; no text a run printed reaches a wake.

## Migration

None: no file on disk changes its form. A job that ended `done` before R-159 holds no `criteriaRuns`, so a review of
its branch refuses `CRITERIA_NOT_RUN` until `limen continue` ends it `done` again at a tip, which R-159 then runs
(Risk 1).

## Risk

1. At the deployment of stage 6, a done, unreviewed ticket job of a project needs one `limen continue` before its
   review; `CRITERIA_NOT_RUN`'s message says so.
2. A wake waits for the whole run: the ticket's `Check` criteria and the gate, each bounded by its timeout (30 min by
   default, R-159 Decision 7), and a lost runner by the sweep's one restart (R-159 Decision 9).

## Rollback

`git revert` of the R-162 commit; no data changes form.

## Decisions

Settled by `limen-rebuild-79` on 2026-12-04 under D-183 and D-186 from R-159's inventory (open points 16, 17, 23, 26)
and the sources quoted in `## Problem`; each is Adrian's to overturn.

- Decision 1 [17]: the refusal reuses R-064's reviewed-job lookup (T-25) and asks for a `passed` entry for exactly the
  candidate: A-031 (7) ties a run to its tip, and the review reviews that commit.
- Decision 2 [17, 26]: the codes are `CRITERIA_FAILED`, `CRITERIA_PENDING` and `CRITERIA_NOT_RUN`, not the inventory's
  `CHECKS_*`: R-159 names the field `criteriaRuns` and the line "Criteria" to keep R-122's "check runs" apart (T-18).
- Decision 3 [17]: no refusal when no record names the branch (a GitHub PR review: no Limen job, no runs) or the
  record holds no `ticket` (R-063 Decision 5: no criteria; R-159 Decision 2: no run); a group review follows the same
  rule, since its team's branch is a record's branch. A job that ended before R-159, or `failed` or `stopped`, has no
  run for its tip and refuses `CRITERIA_NOT_RUN` (A-031 (7) has no exception; Risk 1).
- Decision 4 [16 (a)]: one wake, held while the run is pending, not two wakes; the sweep's recovery of R-159 ends
  every `pending` entry, so a hold always ends.
- Decision 5 [16, 26]: the line opens "Criteria", carries IDs, counts and the tip only (A-008, `wake-text.ts:1-4`),
  and is one function for the wake and `limen show`, as `verdictLine` is (T-25); a golden per outcome (D-092's note).
- Decision 6 [23]: the reviewer's "and the judgments" only when its record holds criteria (D-121: only what is true;
  R-064 records the fixed judgments for every Limen review, so a review spawned by Limen always holds them).
- Decision 7 [D-219]: of `templates/reviewer.md:9`, only the sentence on the full checks leaves: code now runs them at
  the candidate before a ticket's review (T-09); the focused checks remain the reviewer's judgment.
- Decision 8 (2026-12-05/06, the night run; review round 1, `review.md` → Round 1; (2) and (3) night defaults, for
  Adrian to confirm, D-054 (2) (b)): the findings to fix. (1) The test "a held completion wake is delivered once the
  job's criteria run ends…" checks the release alone (that the held wake goes once the run ends), so it fails at HEAD
  for that one reason; the `Criteria at` line stays pinned by `test/job/wake-text.test.ts` (T-29 (3)). (2) The wake's
  line of a `not run` run names no reason: `Criteria at <sha12>: not run; limen show <id> prints why.`, since a reason
  can hold thrown text such as git's stderr with a path the job committed (`src/job/criteria-runs.ts:233`), and A-008
  keeps every text the job can influence out of a wake, as the advisory wake names its note and never its text
  (`docs/jobs.md:52`); `limen show` keeps the reason on its line; Change 2's `not run (<reason>)` reads so, and its
  golden follows. (3) The refusal keeps its scope, every `--role reviewer` spawn whose branch a ticket's job record
  names, a spawn without `--review` too, since A-031 (7) lets no review of a ticket's job start before its run passed;
  a test pins that a reviewer without `--review` on such a branch refuses as one with it does, and `docs/jobs.md` and
  `outcome.md` say so. Finding 3 needs no change (Deviation 1).
- Decision 9 (2026-12-06, the night run; settled under D-183 and D-186 by D-133's method, as D-211, D-218 and D-225;
  night default, for Adrian to confirm): in fix round 1 the implementer's first AC-1 run failed once, 1 of 151, on
  this ticket's new test "CRITERIA_FAILED: a reviewer spawned without --review on the branch of a ticket's job whose
  criteria run failed …" (`test/cli/spawn.test.ts:1506`), its assertion output not kept (`outcome.md` → Deviation 7).
  Its cause, read from the code and not reproduced: the criteria runner writes the run's outcome under the job's lock
  and removes the lock after it, so a test's snapshot taken as soon as `waitJob` sees the outcome may still hold
  `.limen/jobs/<id>/.lock`; the fix is in the test's own helper (`ticketWorker` waits until the lock is gone). Measured,
  not rerun for a green result: 10 runs of `node --test --test-name-pattern="CRITERIA_" test/cli/spawn.test.ts` on the
  final tree, 10 of 10 pass (5 of 5 tests each, 12–13 s). The same gap in `waitJob` (`test/plant.ts`) for other tests
  is the code's reading only, with no failure seen, so it is `outcome.md` → Open point 3 for the day, not a finding.
