<!-- PL: Specyfikacja zmiany narzędzia same-task.mjs przed krokiem 4.8 (D-155): runner czyta joby z record.json, jedynego
pliku stanu joba od R-021, a format jednego pliku na pole z B.2 czyta dalej. Bez tego na a0.4.1 każdy job wyglądałby na
działający, próba trwałaby do limitu czasu i nie miałaby kandydata. Stan: zrobione przez sesję główną, recenzja PASS w
rundzie 2. -->

# The same-task runner reads a job's `record.json` (D-155, step 4.8)

## Problem

Step 4.8 runs M-05's three attempts with B.2's runner (`adrian-rebuild/tools/same-task.mjs`, D-155) against Limen at
the deployed `a0.4.1`. The runner reads a job as one plain file per field below `.limen/jobs/<id>/` (`role`, `state`,
`pid`, `tip`, `started-at`, `finished-at`; `readJobs`, `adrian-rebuild/tools/same-task.mjs:108`), the format of
`rebuild-base`. Since R-021 a job folder holds one `record.json` and none of those files (`docs/jobs.md` at `a0.4.1`,
"Each job folder `.limen/jobs/<id>/` holds one `record.json`"; `src/job/record.ts:44` at `a0.4.1`). The record has no
tip: it holds `base` and `commits`, the job's commits on its branch as `git log --oneline <base>..<branch>` lines,
newest first, written when the job ends (`src/job/finalize.ts:255` at `a0.4.1`), where `rebuild-base` wrote `tip` as
the worktree's HEAD at the same moment (`src/job/record.ts:108` at `rebuild-base`).

With the runner unchanged, every job of an attempt reads `state: null`, which `isRunning` counts as running: the
conversation never settles (an owner turn while a job runs is not answered as the end), each attempt runs to its time
limit, `stopJobs` stops jobs that already ended and waits up to 10 minutes for files that never come, and
`newestDoneWorker` finds no candidate, so `evaluate` refuses. The measurement could not run (found by the main session
before the smoke attempt, `evidence/m05-after-a041.md`).

## Change

In `adrian-rebuild/tools/same-task.mjs`:

1. `readJobs` reads a job folder that holds `record.json` from the record: `role` (`null` stays `null`), `state`,
   `pid` (`identity.pid`, `null` without an identity), `started` (`startedAt`), `finished` (`finishedAt`) and `tip`.
   A folder without `record.json` is read as before, file by file, so B.2's format stays readable. A record that does
   not parse is a runner failure (exit 4, as a git or file failure), not a job without state.
2. The tip of a record: `null` when `commits` is `null` (not counted); the record's `base` when `commits` is empty (the
   worktree's HEAD had no commit of its own, as `rebuild-base`'s `tip` then was); otherwise the full SHA of the first
   line's abbreviated hash, resolved with `git rev-parse --verify --quiet <hash>^{commit}` in the clone the jobs folder
   belongs to, and the abbreviated hash itself when it does not resolve.
3. A job whose role is `null` counts as a worker for the candidate, as Limen reads it (`job.role || "worker"`,
   `src/runtime/roles.ts:106` at `a0.4.1`); `rounds` still counts the jobs whose role is `reviewer`.
4. `isRunning`: a job runs while it has no state, or its state is `starting` or `running`; the record's `starting`
   (published, its wrapper not yet running) is a running job for the end of the conversation and for the stops.
5. The comments that name the files of `rebuild-base` say that a0.4.1 reads the record and the old files stay
   readable; the file's Polish summary says so.

In `adrian-rebuild/tools/fake-pi-rpc.mjs`: the `spawn` and `finish` steps take `format: "record"` and then write the
job as one `record.json` in the record's shape (`version`, `id`, `role`, `state`, `identity`, `startedAt`,
`finishedAt`, `base`, `branch`, `commits`), the `finish` of a `done` job with its commit on `limen/<job>` and that
commit's `--oneline` line in `commits`; `commits: []` on the step writes an empty list and keeps `main` as the
branch's tip.

## Out of scope

- Anything else in the runner: the owner message, the fixed reply, the end of an attempt, the stops' order, the
  contamination check, the M-05 counts, `evaluate` and `report` stay as they are.
- Limen itself, the record's schema and `limen show`: the runner reads the files, as it did at B.2.
- The seat commands of step 4.8 (`evidence/m05-after-a041.md`); the runner's checkout on the seat moves to this commit
  as one of them.

## Acceptance

- AC-1: `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0.
- AC-2: the new tests fail with the `same-task.mjs` of `HEAD` (run by the main session on a copy of `HEAD` with the new
  test and fake files, recorded in `outcome.md`).
- AC-3: `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-4 (judgment): an attempt whose jobs are records ends when the coordinator settles with no running job, names the
  newest `done` worker as its candidate with a full SHA that `evaluate` can check out, sees it as landed when `main`
  holds it, and counts the reviewers as rounds; a running record job at the time limit is stopped once with
  `limen stop`; B.2's format gives the results it gave before.

## Migration

None: the tool reads both formats. The seat's runner checkout (B.2's, at `91cc2e4`) moves to this commit before the
smoke attempt.

## Risk

A record field read wrongly would give a wrong outcome or candidate for the three attempts; the smoke attempt on the
seat (a worker, a wake, a review and land in a real a0.4.1 clone) shows the runner's reading of real records before
the attempts, and each attempt's `result.json` lists the jobs as read.

## Rollback

`git revert` of the commit `Tools: the same-task runner reads a job's record.json …`; B.2's format is read either way.

## Decisions

- The change is the session's reading of D-155 (the three attempts run with B.2's runner against the deployed tag):
  the runner follows the on-disk format of the Limen it measures, and keeps every rule of an attempt; B.2's result is
  unchanged (z. 40).
- Review round 1 (FAIL, `review.md`), fixed by the main session: the time-limit test has a done record job beside the
  running one and only the running one is stopped (it failed at `HEAD` neither before); the stops read a record that
  does not parse as a job of unknown state, so `limen stop` still runs for it; the fake writes a record by rename;
  each new test checks one mechanism (two tests split into five); the git call that resolves a record's tip takes the
  attempt's environment; the comments name a0.4.1's stop and the exit-4 cause; the plan's wording names the files.
