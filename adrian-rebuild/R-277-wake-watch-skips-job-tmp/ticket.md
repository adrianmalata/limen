<!-- PL: Ticket R-277 (etap 11, a1.1.1, z D-310): hook budzenia koordynatora obserwuje rekurencyjnie cały folder
`.limen/jobs`, a w nim folder tymczasowy każdego joba, w którym testy zostawiają setki tysięcy plików cache Node'a.
Obserwacja pomija teraz folder `tmp` każdego joba, więc te pliki nie kosztują koordynatora ani zdarzeń, ani uchwytów
inotify. Stan: zamknięty 30.12. -->

# R-277 The wake hook's watch skips each job's temporary folder
Vision: none — a cost of the coordinator's process that slows the seat for Adrian (D-309, D-310)

## Problem

- D-310 (1), 2026-12-30: "259,578 of the 279,137 entries of synchronizer's `.limen/jobs` are
  `<job>/tmp/node-compile-cache`, Node's compile cache in the job's own `TMPDIR`, which every Node process of its tests
  fills, below the folder that the coordinator's wake hook watches recursively. On the laptop, Node 26.13.1, 400 new files
  a second in one such folder: 4.0 % of a core with 5,000 files there, 11.7 % with 60,000, and 0.0 % with the same 60,000
  once `fs.watch`'s `ignore` skips the job's `tmp`."
- D-310 (2): "R-277, the wake hook's watch skips each job's `tmp` (S)".
- D-309 (1): the coordinator's process held 5,856 inotify watches on the seat.
- The place: `watchJobs` in `hook/wake.ts` calls `watch(jobs, { recursive: true }, …)`. On Linux Node walks the tree
  itself and adds one watch per folder and file it finds. `jobsChanged` then schedules a sweep for each event that is
  neither progress nor notify bookkeeping, so a job's temporary file also starts sweeps.
- The folder's one definition is `jobTemporaryFolder` in `src/config.ts` (`join(jobDir, "tmp")`). Nothing the hook reads
  lies below it: records, receipts and progress are beside it.
- **Node's `ignore`** (read 2026-12-30): added to `fs.watch` in 24.14.0 and 25.5.0 (PR 61433, the release posts). Its
  function gets the path relative to the watched root and returns `true` to ignore; Node's recursive watch asks it before
  it adds an entry, so an ignored folder is neither listed nor watched, also one made after the start. A probe on
  26.13.1 confirms it: the function was asked for `job1/tmp` and for nothing below it, no event came from a file below
  it, and a file beside it gave its events. An older Node 24 does not know the key and passes over it, so the watch
  works there as today, at today's cost; `engines` stays `>=24`. The seat runs 26.15.0.
- `@types/node` 24 in the lockfile does not declare `ignore`.

## Change

1. `hook/wake.ts`: `watchJobs` passes an `ignore` function that is true for the temporary folder of a job folder
   directly below the watched folder, as `jobTemporaryFolder` names it, and for nothing else, so `tmp` at any other depth
   and a job folder named `tmp` stay watched. A comment says why (the cost, D-310) and from which Node it has an effect
   (24.14.0, 25.5.0). The option is typed without a cast to `any` and without a new dependency.
2. `test/hook/wake.test.ts`: a test written first that fails before the change. With the hook started on a job that has a
   `tmp` with a folder below it and a second folder beside it, and with a job folder of the same form made after the
   start, the process holds an inotify watch on the folders beside `tmp` and none on `tmp` or below it, read from
   `/proc/self/fdinfo` by the folders' inodes; and a job that then finishes still wakes the coordinator through the event,
   as the file's other tests see it.

## Out of scope

- What fills the folder: the compile cache also stays in the job's folder and goes with it into the archive. Whether it
  should be removed at the job's end is material of the batch (D-311 (3)).
- The hook's sweeps, their timers and every other event.
- `hook/steering.ts`, which watches only a job's `steer` folder.

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts` → exit 0.
- AC-2: `npx tsc --noEmit` → exit 0.
- AC-3: `npx biome check --error-on-warnings hook src test` → exit 0.
- AC-4: `node --test test/structure.test.ts` → exit 0.
- AC-5 (judgment): the ignored path comes from `jobTemporaryFolder`, not from a second spelling of `tmp`; the new test
  waits on a state and not on a time (T-31), and fails before the change for the watch on `tmp` alone.

## Migration

None: no format changes. The coordinators take the change at their next start.

## Risk

- A file the hook needs below a job's `tmp` would be seen only by the timer's sweep. None is there today.
- The effect on the seat is a measurement of step 11.3 (M-16).

## Rollback

`git revert $(git log --format=%H --grep='^R-277:' limen-a1.1.0 --)`.

## Decisions

- 1 (2026-12-30, `limen-rebuild-139`, from review round 1, note 1, proven): the Problem's "one watch per folder and file"
  is wrong. Node's recursive watch on Linux holds one inotify watch per folder (and per symbolic link) and none per
  ordinary file; a file costs it a tracked entry and events. So the two new comments, on `JOBS_WATCH` in `hook/wake.ts` and
  above the new test in `test/hook/wake.test.ts`, state a false cost. **Fix**: both name what is true, that every file a
  job's tests write there gave the coordinator's process events, whose CPU cost grew with the files already there (D-310),
  and speak of watches only for folders. Comments alone change: no line of code, no test's title or assertion.
