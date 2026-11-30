<!-- PL: Specyfikacja zmiany narzędzia same-task.mjs w kroku 4.8 według D-157: próba kończy się przy pierwszym landzie
joba workera do main klonu (w najbliższej chwili ciszy koordynatora, także gdy działa już następny job, który runner
wtedy zatrzymuje), a kandydatem jest wylądowany worker. Powód: na a0.4.1 koordynator po landzie F013 sam brał kolejne
tickety projektu aż do limitu 180 min, więc próba kończyła się timeoutem z kandydatem z innego ticketu. Stan:
zrobione (delegated; przebieg przyjęty mimo unieważnienia przez guard, D-158; recenzja PASS w rundzie 1). -->

# The same-task runner ends an attempt at the first land (D-157, step 4.8)

## Problem

Step 4.8 runs M-05's three attempts of synchronizer's F013 with B.2's runner (`adrian-rebuild/tools/same-task.mjs`)
against the deployed `a0.4.1`, in isolation I1 (D-155). The runner's end and candidate follow D-021: "The attempt ends
when the coordinator is idle with no running job, or at the time limit; the reference tests and the project gate then
run on the tip of the newest `done` worker job" (`ownerTurn` and `converse`, `adrian-rebuild/tools/same-task.mjs:330`,
`:358`; `newestDoneWorker`, `:504`). D-021 (2): the time limit is at least 3 hours; `report` counts an attempt as
passed only when its outcome is `finished` and its evaluation passes (`reportOnce`, `:704`).

The first attempt, `f013-1` (2026-11-30, `evidence/m05-after-a041.md`), shows that at `a0.4.1` the coordinator does
not go idle after the ticket:

- F013 was done in 25 minutes: its worker ran 10:14:44–10:31:01 UTC, its review returned `PASS` at 10:37:57, and after
  the first fixed reply the coordinator ran `limen land` (a fast-forward of the clone's `main` to the worker's commit
  `681014b`) and reported it; the second owner turn came at 10:39:49.
- After the second fixed reply it took the project's next tickets on its own (F004, F006 with a repair, F007 with a
  repair and a second review, F008), one job at a time, and was never idle with no running job, so no owner turn came
  again. The time limit ended the attempt at 13:14:24: outcome `timeout`, 13 jobs (7 workers, 6 reviewers; the
  running reviewer stopped by the runner, `stops` exit 0), `landed` false, and the candidate the newest `done` worker,
  F008's (`bfb8b0e`), not F013's.
- The second attempt, `f013-2`, did the same: at 13:47 its jobs folder held F013's worker `done`, two F004 jobs `done`
  and an F006 job `running`; Adrian stopped it and the queued third attempt (D-157's first part), and stopped its
  running job's scope.

So under the runner's rules every attempt at `a0.4.1` runs to the limit, fails as `timeout`, and its candidate is
another ticket's worker: the measurement does not measure F013, and each attempt spends three hours of the Max window.

Decisions this change relies on:

- D-157 (Adrian, Q-119 option A, 2026-11-30): the runner ends an attempt at the first land into the clone's `main`;
  the candidate is the worker job that landed, and the runner stops the coordinator and any following job as at the
  time limit. Without a land nothing changes (the end when idle with no running job, or the limit; the newest `done`
  worker). The input stays (D-049 (3): the owner message stays as D-021 has it), B.2's result stays (D-050, z. 40:
  B.2's valid attempts had no job), `f013-1` and `f013-2` stay as diagnostics, and three new attempts follow.
- D-049: an attempt with no job has no candidate; a coordinator's own commit of code is no delivery.
- D-021 (2) and (3): the time limit; an attempt interrupted by the subscription limit is void and runs again.

## Change

In `adrian-rebuild/tools/same-task.mjs`:

1. **The first land.** A land has happened when a job whose role is `worker` (or `null`, as `newestDoneWorker` reads
   it) is `done`, has a tip, and its tip is an ancestor of the clone's `refs/heads/main` but not of the attempt's
   start commit (`git merge-base --is-ancestor <tip> refs/heads/main` exits 0 and `git merge-base --is-ancestor <tip>
   <commit>` exits 1, both with the attempt's environment). The runner looks for it at most once per owner-turn
   check, and reads the jobs and runs `merge-base` only when `refs/heads/main` differs from the start commit.
2. **The end.** At the moment an owner turn is checked (the coordinator not active, no prompt awaiting its start, no
   prompt awaiting its answer, and the settle time passed since its run ended), the runner ends the attempt with the
   end `first-land` once a land has happened, **whether or not a job is running**; the check comes before the rule
   that a running job defers the owner turn. The turns are recorded as the `finished` end records them: the previous
   turn's `progressAfter` from the marks, and a last turn with `replied: false` and the last reply. No fixed reply is
   sent.
3. **The stops.** After the end `first-land` the runner stops Pi first, then every running job with `limen stop`, as
   `timeUp` does at the time limit (the same `stopJobs`, its waits and its record of each stop), with the reason
   `same-task first land`. The stops go to `stops` in `result.json`.
4. **The candidate.** With the end `first-land`, the candidate is the newest `done` worker job whose tip has landed by
   item 1's rule (by `finished`, as `newestDoneWorker` orders); `landed` is then true. With any other end the
   candidate stays the newest `done` worker job.
5. **The outcome.** `outcome` is `first-land` (or `void-limit` and `void-contaminated` over it, as for any end), and
   `end` is `first-land`. `report` counts an attempt whose outcome is `finished` or `first-land` as passed when its
   evaluation passes; `void-*` stays void and `timeout` stays not passed.
6. The usage text, the comments that state the end of an attempt and the file's Polish summary name the first land.

In `adrian-rebuild/tools/fake-pi-rpc.mjs`, only if the scenarios cannot express it today: a run step that moves the
clone's `main` to a job's branch, as `limen land` does by fast-forward.

In `adrian-rebuild/tools/test-same-task.mjs`: the tests of AC-4, and the expectations of the existing scenarios in
which a worker lands, which now end `first-land`.

## Out of scope

- The owner message, the fixed reply, the touchpoint definition, the contamination check, the M-05 counts, `evaluate`,
  the record reading of the previous change (`evidence/same-task-record/`) and B.2's format: unchanged.
- Limen itself, the projects and the seat commands of step 4.8 (`evidence/m05-after-a041.md`); the seat's runner
  checkout moves to this commit as one of them.
- A re-score of `f013-1` and `f013-2`: they stay as diagnostics (D-157).

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0.
- AC-2: the new and changed tests fail with the `same-task.mjs` of `HEAD`: `node adrian-rebuild/tools/fails-before.mjs
  --out node_modules/.rebuild-review/same-task-first-land.fails` → exit 0, or, when that tool does not fit a folder
  outside `R-NNN`, the main session's run on a copy of `HEAD`'s runner with the new test and fake files, recorded in
  `outcome.md`.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4 (judgment, each a test): (a) a worker lands, then the coordinator spawns another job and ends its run: the
  attempt ends `first-land` at the next quiet moment, Pi is stopped before the jobs, the running job is stopped once
  with the reason `same-task first land`, the candidate is the landed worker with `landed` true, and the last owner
  turn is recorded unanswered; (b) a worker lands and the coordinator goes idle with no job: the end is `first-land`
  with no stop and no fixed reply after the land; (c) the coordinator commits to `main` itself with no job: no
  `first-land`, the attempt ends as before; (d) a `done` worker whose tip is the start commit (no commit of its own)
  and `main` unchanged: no `first-land`; (e) `report` counts a `first-land` attempt whose evaluation passes as passed
  and one whose evaluation fails as not passed; (f) every test of B.2's format and of the record format that has no
  land gives the result it gave before.

## Migration

None: the tool's `result.json` gains one value of `end` and `outcome`; `report` reads the old files as before.

## Risk

- A worker with no commit of its own whose base is a later `main` (after a coordinator's own commit) would count as a
  land with the coordinator's code as its tip; D-049 makes such code no delivery, and the hidden tests then judge it.
  Not seen in B.2, the smoke attempts or `f013-1`.
- The end aborts nothing mid-run: it waits for the coordinator's run to end, so its last reply (the report of the
  land) stays in the session and in the last owner turn.
- A land that only a later run would make (the coordinator still waiting for a review) does not end the attempt early,
  since the rule needs a worker's tip in `main`.

## Rollback

`git revert` of the commit `Tools: the same-task runner ends an attempt at the first land …`; the attempts then run to
idle or to the limit, as at `9ba0816`.

## Decisions

- D-157 (2026-11-30, Adrian, Q-119: "rekomendacja", option A), quoted in `## Problem`.
- The end waits for the coordinator's quiet moment rather than aborting its run at once, so the report of the land is
  kept (the main session's reading of D-157: "as at the time limit" names the stops, and a run in progress at the
  time limit is aborted only because the time is up).
- Q-120 (2026-11-30, Adrian: "rekomendacja", option A; the precedents are D-035, D-089 and D-099): `review-guard.mjs
  compare --git` voided the implementer's run only because `## Change` did not name
  `adrian-rebuild/tools/test-same-task.mjs`, which AC-1 and AC-4 need and the main session's prompt to the
  implementer put in scope; HEAD, the refs, git's config, hooks and the other reserved paths were unchanged. Adrian
  accepted the run: `## Change` names the test file, the main session takes a new `snapshot --git` and runs
  `compare --git` again, which must exit 0.
