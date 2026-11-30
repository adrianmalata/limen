<!-- PL: Wynik zmiany narzędzia same-task.mjs według D-157: próba kończy się `first-land` przy pierwszym landzie joba
workera do main klonu, w chwili ciszy koordynatora także przy działającym jobie, który runner zatrzymuje po Pi
z powodem `same-task first land`, a kandydatem jest wylądowany worker; `report` zalicza `first-land`. Fałszywy Pi
dostał krok `commit` (własny commit koordynatora), bez którego nie da się zapisać przypadku (c). Dowody: test narzędzia
77/77, Biome, check.mjs, bramka 1618/1618 sesji głównej i 12 testów padających na runnerze z HEAD (przebieg sesji
głównej); recenzja PASS w rundzie 1. Stan: zrobione. -->

# Outcome: the same-task runner ends an attempt at the first land

## Done

- `adrian-rebuild/tools/same-task.mjs`:
  - Item 1, the land: `newestLandedWorker` reads the clone's `refs/heads/main` first and returns null while it is the
    start commit; once `main` has moved, it takes the `done` jobs whose role is `worker` or `null` and that have a tip,
    and keeps those for which `git merge-base --is-ancestor <tip> refs/heads/main` exits 0 and `git merge-base
    --is-ancestor <tip> <commit>` exits 1, both with the attempt's environment; the newest of them by `finished`, as
    `newestDoneWorker` orders (both now share `doneWorkers` and `newest`).
  - Item 2, the end: `ownerTurn` returns the end (`first-land`, `finished`) or undefined. When the coordinator is not
    active, no prompt awaits its start or its answer, and the settle time has passed since it went idle, a land ends
    the attempt as `first-land` before the rule that a running job defers the owner turn. The turns are closed as the
    end `finished` closes them (`closeTurns`: the previous turn's `progressAfter` from the marks, then a last turn with
    `replied: false` and the last reply); no fixed reply is sent. So that the land is seen while a job runs, the
    running-job rule records `jobSeenAt` instead of moving `quietSince`; the owner turn without a land still needs
    the settle time since both, so its timing is as before. A prompt Pi refused with no run started still fails the
    attempt with exit 4 before either end (`failOnRefusal`), so no protocol error is hidden by the land (T-01).
  - Item 3, the stops: after `first-land`, `afterFirstLand` stops Pi, then every running job with `stopJobs` (its
    waits and its record of each stop) and the reason `same-task first land`; the stops go to `stops` in
    `result.json`. Nothing is aborted: the coordinator's run has ended.
  - Item 4, the candidate: with the end `first-land`, `summarize` takes `newestLandedWorker`; with any other end,
    `newestDoneWorker`. `landed` is computed as before, so it is true for a landed candidate.
  - Item 5, the outcome: `outcome` and `end` are `first-land` (the void outcomes override it as before); `report`
    counts an attempt as passed when its outcome is `finished` or `first-land` (`PASSING_ENDS`) and its evaluation
    passes.
  - Item 6: the usage comment (one line on how `run` ends an attempt), the comments of `ownerTurn`, `converse`,
    `reportOnce` and the candidate, and the Polish summary name the first land.
- `adrian-rebuild/tools/fake-pi-rpc.mjs`: a run step `commit`, the coordinator's own commit on `main` with no job (a
  fast-forward to a new commit on `main`'s tree), for AC-4 (c); the existing `land` step already expresses a land.
  The Polish summary names it.
- `adrian-rebuild/tools/test-same-task.mjs`: twelve new tests and three changed ones (below); the Polish summary.

## New tests (AC-4)

- (a) describe "a worker lands, then the coordinator takes the next ticket and ends its run while its reviewer runs"
  (record jobs; after the fixed reply the coordinator's run lands `w1`, spawns `w2`, which ends `done` in that run,
  and spawns the reviewer `r2`, which is still running at the end, as at the end of `f013-1`), one mechanism each:
  - "the attempt ends first-land at the coordinator's next quiet moment, although a job runs"
  - "Pi is stopped before the stops of the first land"
  - "the running job is stopped once, with the reason same-task first land, and the stop is in stops"
  - "the candidate is the landed worker, not the newer done worker that has not landed, and landed is true"
  - "the turn before the land gets its progress, and the last owner turn is recorded unanswered"
- (b) describe "a worker lands and the coordinator goes idle with no job running":
  - "the attempt ends first-land and stops no job"
  - "no fixed reply is sent after the land"
- (c) "a coordinator's own commit on main with no job is no land: the attempt ends finished as before"
- (d) "a done worker whose tip is the start commit, main unchanged, is no land: the attempt ends finished"
- (e) "report counts a first-land attempt as passed when its evaluation passes, and as not passed when it fails"
- Item 1's "not of the start commit" with `main` moved, and item 4: "after a land, a newer done worker whose tip is
  the start commit is not the candidate" (a worker with no commit of its own, spawned before the land, ends after it).
- (f): the 63 tests that are neither new nor changed give the results they gave before (all pass at `HEAD` with the
  new fake, and after the change).

## Changed tests (by the new end rule)

The two existing scenarios in which a worker lands now end `first-land`; their scenarios are unchanged, only these
expectations change:

- "Pi gets the owner message once and the fixed reply at each owner turn" → "… at each owner turn before the land":
  the prompts are the owner message and one fixed reply, not two; after the land and its report the attempt ends, so
  the second fixed reply is not sent (item 2). The scenario's last run (`NOTHING_MORE`) is now never played.
- "it ends finished with two touchpoints: progress after the first reply, none after the second" → "it ends
  first-land with one touchpoint: progress after the reply, then the land's report unanswered": `outcome`
  `first-land`, `touchpoints` 1, and the turns are the reply before the land (`progressAfter: true`) and "Landed."
  with `replied: false`.
- In the record describe, "it ends finished once the jobs are done, not at the time limit" → "it ends first-land once
  the done worker has landed, not at the time limit, and stops no job": `outcome` `first-land`; the check that no
  `limen stop` runs stays, so a done record job read as running would still fail it.

The other tests of both describes (the candidate, the jobs and rounds, the tokens, Pi's start, the transcript) keep
their expectations and pass.

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0, 77 tests, 77 pass, 0 fail, 23.3 s.
- AC-2: see `## Fails before`.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild` → exit 0 ("Checked 36 files", no errors);
  `node adrian-rebuild/tools/check.mjs` → exit 0 ("PL summaries: 393 files; … 0 errors").
- AC-4: the tests above, mapped to (a)–(f).
- The gate, the main session's run: `node adrian-rebuild/tools/gate.mjs --out
  node_modules/.rebuild-review/same-task-first-land.gate` → exit 0, 1618 tests, 1618 pass, 0 fail, 395.7 s.
- Review: `PASS` in round 1 with six notes (`review.md`); `review-guard.mjs compare` → exit 0 after it,
  `review-verdict.mjs` → exit 0.

## Fails before

`fails-before.mjs` runs only test files named `*.test.*`, so the check runs as AC-2's alternative names it: `HEAD`'s
runner (`856bd98`) with the new test and fake files, in a temporary directory (`<tmp>` below). The main session ran it
after `compare --git` (exit 1, 77 tests, 65 pass, 12 fail, the twelve below); the implementer's run and the
reviewer's in-memory run gave the same twelve.

```
git archive --format=tar HEAD adrian-rebuild/tools | tar -x -C <tmp>/head-runner
cp adrian-rebuild/tools/test-same-task.mjs adrian-rebuild/tools/fake-pi-rpc.mjs <tmp>/head-runner/adrian-rebuild/tools/
node --test <tmp>/head-runner/adrian-rebuild/tools/test-same-task.mjs
```

`same-task.mjs` there was byte-identical to `git show HEAD:adrian-rebuild/tools/same-task.mjs`, and the test file to
the working tree's. Result: exit 1, 77 tests, 65 pass, 12 fail. The failing tests, each with what `HEAD` gave:

1. "Pi gets the owner message once and the fixed reply at each owner turn before the land" (changed): a second fixed
   reply was sent.
2. "it ends first-land with one touchpoint: progress after the reply, then the land's report unanswered" (changed):
   `finished`.
3. "it ends first-land once the done worker has landed, not at the time limit, and stops no job" (changed):
   `["finished", []]`.
4. (a) "the attempt ends first-land at the coordinator's next quiet moment, although a job runs": `["timeout",
   "timeout"]` (the reviewer ran until the limit).
5. (a) "Pi is stopped before the stops of the first land": no stop with the reason `same-task first land`.
6. (a) "the running job is stopped once, with the reason same-task first land, and the stop is in stops":
   `[["stop", "r2", "same-task time limit"]]`.
7. (a) "the candidate is the landed worker, not the newer done worker that has not landed, and landed is true":
   `w2`, `landed` false.
8. (a) "the turn before the land gets its progress, and the last owner turn is recorded unanswered": only the turn
   before the land.
9. (b) "the attempt ends first-land and stops no job": `finished`.
10. (b) "no fixed reply is sent after the land": one fixed reply after the land.
11. "after a land, a newer done worker whose tip is the start commit is not the candidate": `w2`.
12. (e) "report counts a first-land attempt as passed when its evaluation passes, and as not passed when it fails":
    "passed 0 of 2; pass^2: no; void: 0".

The two tests that pass at `HEAD` are the guards (c) and (d): each asserts that an attempt with no land ends as it
ended before, which `HEAD`, with no first land at all, does by construction. The 63 tests that are neither new nor
changed pass at `HEAD` with the new fake, so the fake's existing steps are unchanged.

## Deviations

1. `fake-pi-rpc.mjs` gets a `commit` step that `## Change` does not list (it lists only a land step, which the fake
   already had). AC-4 (c) needs the coordinator's own commit on `main` with no job, and no step of the fake could make
   one: `land` merges a job's branch, and `finish` needs a job folder.
2. AC-2 per test: the guards (c) and (d) pass at `HEAD` (above); every test of the new mechanism fails there.
3. `adrian-rebuild/tools/test-same-task.mjs` was in the task's scope but not named in the ticket's `## Change`, so
   `review-guard.mjs compare --git` voided the run (exit 1, the test file as a reserved path). Adrian accepted it
   (Q-120 → D-158): `## Change` names the file, and a new `snapshot --git` and `compare --git` exit 0.
4. Item 1's reading: the land search reads `refs/heads/main` once per owner-turn check and runs `merge-base` only after
   `main` has moved; the jobs it checks come from the read the owner-turn check already made for the running-job rule
   (every check read the jobs before this change too), so the search adds no read of the jobs.
5. (a) has two jobs after the land (`w2` done, `r2` running) where AC-4 (a) names one, so that its candidate test
   tells the landed worker from the newest done worker; the extra test for a worker with no commit of its own is in
   addition to AC-4.

## Open points

- Review note 3: `summarize` searches for the landed worker again after the stops. A job spawned after the land that
  ended `done` with no commit of its own before the end would count as landed (its tip the post-land `main`) and, as
  the newest, name the candidate; its tip holds the landed code, so the evaluation is the same, only the id differs.
  Not fixed: the end comes at the coordinator's next quiet moment, a following job is then running and the stop
  leaves it not `done`.
- Review note 4: `ancestor()` reads a `merge-base` status other than 0 or 1 as "not landed" without naming it, as the
  `landed` field did before this change; the attempt then ends as it would without D-157. The tips are commits of the
  same clone, so the status needs a damaged record; not fixed here.

## Unmeasured

`unmeasured` (M-05): the runner's end and candidate on real `a0.4.1` attempts (the coordinator's quiet moment after a
real `limen land`, the stop of a real following job) show only in step 4.8's three new attempts on the seat
(`evidence/m05-after-a041.md`).
