<!-- PL: Wynik zmiany narzędzia same-task.mjs przed krokiem 4.8: runner czyta zadania z record.json (stan, pid, czasy,
tip z pierwszego commita albo z bazy), a bez niego z plików pól jak przy B.2; rekord, który się nie parsuje, kończy
próbę kodem 4, ale zatrzymania i tak go próbują. Fałszywy Pi zapisuje zadanie jako rekord przez rename. Dowody: test
narzędzia, bramka, Biome, check.mjs i dziewięć nowych testów padających na runnerze z HEAD. Stan: zamknięte, recenzja
PASS w rundzie 2. -->

# Outcome: the same-task runner reads a job's `record.json`

## Done

- `adrian-rebuild/tools/same-task.mjs`: `readJobs` reads a job folder that holds `record.json` from the record (`role`,
  `state`, `pid` from `identity.pid`, `started` from `startedAt`, `finished` from `finishedAt`, and the tip), and a
  folder without one file by file as before. The tip of a record is the full SHA of the newest line of `commits`
  (resolved in the clone with the attempt's environment; the abbreviated hash when it does not resolve), the record's
  `base` when `commits` is empty, and `null` when `commits` is `null`. A record that does not parse throws
  `RecordError`, which exits 4 like a git or file failure; the stops read such a record as a job of unknown state, so
  they still try `limen stop` on it (R-088). `isRunning` counts `starting` as running; `newestDoneWorker` takes a job
  with no role as a worker. The comments (usage exit codes, `TIMING`, `missingForStop`, `stopJobs` with a0.4.1's
  stop) and the Polish summary say so.
- `adrian-rebuild/tools/fake-pi-rpc.mjs`: `spawn` and `finish` with `format: "record"` write the job as one
  `record.json` by rename (`writeAtomic`), as Limen does: a `done` finish with its commit on `limen/<job>` and its
  `--oneline` line, `commits: []` with the branch at `main`, `broken: true` with a file that does not parse; the other
  steps are unchanged.
- `adrian-rebuild/tools/test-same-task.mjs`: nine new tests, one mechanism each: a describe of three over a whole
  attempt with record jobs (the end, the candidate with the full SHA and `landed`, the jobs and the rounds); at the
  time limit only the running record job is stopped; a record with no role is the candidate; a record with no commits
  has the base as its tip; a record that does not parse exits 4 and its job is still stopped; `starting` is running;
  a record's fields map to the job.

## Proof

- AC-1: `node --test adrian-rebuild/tools/test-same-task.mjs` → exit 0, 66 tests, 66 pass.
- AC-2: on a copy of `HEAD`'s `same-task.mjs`, `same-task-session.mjs`, `pi-rpc.mjs` and `atomic-write.mjs` with the
  new test and fake files, `node --test test-same-task.mjs` → exit 1, 66 tests, 57 pass, 9 fail: every new test (at
  `HEAD` a record job reads `state: null` and counts as running, so the attempts run to their limit with no candidate,
  the done job is stopped too, the record that does not parse exits 0, and `starting` is not running). The 57 older
  tests pass with the new fake, so its old steps are unchanged.
- AC-3: `npx biome check --error-on-warnings adrian-rebuild` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- The gate: see `## Gate`.

## Gate

`node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/same-task-record.gate` → exit 0, 1618 tests,
1618 pass, 364.2 s, before the fixes of review round 1; after them `--out …gate2` → exit 0, 1618/1618, 382.1 s. A
first run of bare `npm run check`, outside the gate's environment, failed 11 `github poll` tests with `unsafe owner or
permissions on /tmp`: the shared `/tmp` (mode 1777) that the gate's private `TMPDIR` (`gate-env.mjs`) replaces; the
change touches no file under `src/` or `test/`.

## Deviations

None from `ticket.md`; the ticket's `## Decisions` holds the fixes of review round 1.

## Unmeasured

The runner's reading of real a0.4.1 records: the smoke attempt of step 4.8 on the seat (`evidence/m05-after-a041.md`).
