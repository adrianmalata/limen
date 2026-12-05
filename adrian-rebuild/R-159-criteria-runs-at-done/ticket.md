<!-- PL: Ticket R-159 (A-031 (3), (6), (7), (8), A-059, A-015, T-03, D-217, D-219): Limen sam uruchamia każdy `Check`
ticketu i komendę bramki projektu (`gateCommand` w `limits.json`), gdy job piszący z zapisanym ticketem kończy się
`done`: raz na czubek, w osobnym worktree na czubku, każdy `Check` we własnym scope systemd poza scope joba, na koncie
agentów, z limitem czasu i ogonem wyjścia w rekordzie (`criteriaRuns`) i pełnym wyjściem w pliku. Odmowa recenzji,
wstrzymanie wake i jego linia to R-162 (podział D-219). Stan: `ready` od 4.12 (`limen-rebuild-78`), z inwentarza
`evidence/inventories/R-159.md`; `done` 5.12 (noc, zbłąkany plik usunięty przez Adriana, runda poprawek 1, recenzja
PASS w rundach 1–2). -->

# R-159 Limen runs every `Check` and the project gate command at a job's end, once per tip, outside its scope

## Problem

A-031 (3), (6), (7): Limen itself runs every `Check` of a ticket and the project's gate command at the tip, with its
own timeout (default 30 min), outside the model session, on the agents' account, once per tip when a job reaches
`done`; exit code and output tail per ID go to the record. A-059: every `Check` has its own timeout, independent of the
job, and the 80 % steer tells a writing role "Limen runs the checks". At `677a881c` no code runs a criterion: R-063
records the criteria (`ticket`, `criteria`, `criteriaCommit`), and the worker's template asks the model to run "the
project's full checks once" (`templates/worker.md:31`).

The facts, with `path:line` at `677a881c`, are in `adrian-rebuild/evidence/inventories/R-159.md` (§1–§11); this
ticket cites them by section. The ones the change rests on:
1. Every job's end passes `finalizeJob` (`src/job/finalize.ts:104-164`): one `transition` whose `set` writes the
   terminal fields (`:141-151`), then `afterEnd` (`:158`), then `endJobScope`, which kills every process of the job's
   scope (`:161`, `:203-213`). The wrapper runs inside that scope (inventory §1). After a terminal state the record
   changes only through `writeMarker` or the any-state writers of `writeAnyState` (`src/job/record.ts:956-977`).
2. `startOutsideJob` and `startLimen` (`src/runtime/launcher.ts:107-127`) start a command detached in a
   `limen-run-<token>.scope`, so the job's end does not end it (precedent: `group advance`, an internal registry
   command, `src/registry.ts:1099-1112`). `platform.startInScope` runs `systemd-run --user --scope --quiet --collect`
   with `stdio: "ignore"` (`src/platform/linux.ts:264-283`). The T-26 scan keeps every scope start in `launcher.ts`
   (`test/structure.test.ts:2183-2189`).
3. The environment of a job's code is built from the allow-list (`wrapperEnvironment`, `engineEnvironment`,
   `src/config.ts:614-660`; R-087 (c)); the finisher's own `process.env` differs by path: the wrapper, `limen stop`,
   the sweep (inventory §3).
4. `limits.json` has no gate field (`src/project/limits.ts:63-71`); `maxJobs` is the precedent of a required setting
   and its refusal (`:141-167`); `settingLines` is `limen migrate`'s report of settings (`src/project/owner-drift.ts:
   179-199`). The file is read only from the published copy (D-181).
5. The record: version 1 with optional later fields, 1 MiB cap (`src/job/record.ts:44-53`); `RECORD_FIELDS` is closed.
6. The seat sweep is a oneshot service with `TimeoutStartSec` 300 (`src/platform/systemd-units.ts:58`); it refuses to
   run inside a job's scope.
7. The 80 % steer's texts are `DEADLINE_ASKS` (`src/runtime/wrapper.ts:64-85`), chosen by role alone; its test
   (`test/runtime/wrapper.test.ts:325-342`) asserts no text matches `/checks/i`.
8. The tests' `systemd-run` and `systemctl` (`test/plant.ts:182-251`) emulate any `*.scope`; the plant's ticket has
   one Judgment and no Check (`:123-142`), and `writeLimits` takes extra fields (`:473-482`).

API `systemd` (T-28 (5)): the runner starts each `Check` with the same `systemd-run --user --scope` the launcher
already uses; `## Deployment` 6.1 and 6.5 check it on the seat. Rules: z. 1, z. 14, z. 21; T-01, T-03, T-06, T-09,
T-10, T-18, T-25, T-26, T-27, T-28, T-29, T-38, T-43; A-008, A-015, A-031, A-059; D-121, D-214, D-217, D-219.

## Change

1. `limits.json` gains `gateCommand` (a string, run by `sh`), read by `src/project/limits.ts` with a reader like
   `maxJobs`'s; `limen migrate` and `--dry-run` add a `gateCommand:` line while it is missing (Decision 1).
2. `finalizeJob`'s terminal `set` writes a pending run for the job's tip when the job is eligible (Decision 2);
   `afterEnd` starts the runner, an internal registry command started through `startLimen` in a `limen-run-*` scope,
   before `endJobScope` (Decision 3).
3. The runner (a new module): a detached worktree at the tip, each `Check` of the record's criteria in ID order and
   then the gate as `AC-gate`, each in a scope of its own started in `launcher.ts`, with its timeout, environment and
   output file; it records each result and the run's outcome through a new any-state writer, then removes the worktree
   (Decisions 4–8).
4. The sweep restarts a pending run whose runner is gone, once, and records "not run" with its reason after that
   (Decision 9).
5. `limen show <id>` prints the runs: per tip its outcome, then per ID the exit code, the time and the tail with its
   cut (Decision 10; step 6.5).
6. The 80 % steer: a writing role whose record holds a `ticket` gets "Limen runs the checks" (Decision 11).
7. The texts: `templates/worker.md:31` leaves (T-09: code now runs the full checks at the tip); the passage of
   `templates/manual.md` marked "removed by R-159" leaves; `docs/setup.md` and `docs/jobs.md` describe `gateCommand`
   and the migrate line, as R-062 described its fields (Decision 12).
8. Tests first, each failing at the ticket's base: a new `test/job/criteria-runs.test.ts` with a fixture ticket that
   holds `Check` criteria (pass, fail, timeout, a detached child the timeout must end, a missing gate command); tests
   in `test/project/limits.test.ts`, `test/cli/migrate.test.ts`, `test/job/record.test.ts`, `test/job/finalize.test.ts`,
   `test/cli/sweep.test.ts`, `test/cli/show.test.ts` and `test/runtime/wrapper.test.ts`; the plant writes
   `gateCommand: "true"` (Decision 13).
9. `adrian-rebuild/tools/seat-check.mjs`: the two comments that cite the lines of literals this change moves follow
   them (Decision 15, a night default).

## Out of scope

- The review spawn refused until the runs pass, the wake held while a run is pending and its header line with a
  golden, and the reviewer's "and the judgments" steer: R-162 (D-219).
- Counting a failed run as a round: R-069 (this ticket records a run with results apart from one without, A-015).
- Land's check that the runs are for exactly the tip it merges: R-071. `limen stats`' run times: R-076.
- T-10's registry of limits: R-160 (the 30-min default and the tail's bound join it whichever lands second).
- The project values of `gateCommand`: Adrian sets them through the owner channel at step 6.1.

## Acceptance

- AC-1: `node --test test/job/criteria-runs.test.ts` → exit 0.
- AC-2: `node --test test/project/limits.test.ts test/cli/migrate.test.ts test/job/record.test.ts
  test/job/finalize.test.ts test/cli/sweep.test.ts test/cli/show.test.ts test/runtime/wrapper.test.ts` → exit 0.
- AC-3: `node adrian-rebuild/tools/fails-before.mjs --out node_modules/.rebuild-review/R-159.fails` → exit 0, its run
  in `outcome.md` → `## Fails before`.
- AC-4: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-159.gate` → exit 0.
- AC-5: `npx biome check --error-on-warnings .` → exit 0; `node adrian-rebuild/tools/check.mjs` → exit 0.
- AC-6 (judgment): every `Check` and the gate run outside the job's scope, each in a scope of its own whose end a
  timeout reaches, with an environment built from the allow-list, never inherited; no output of a run reaches a wake,
  an alert or the record beyond its counted tail; a run with exit codes is final for its tip.

## Migration

`gateCommand` is a new optional field; while it is missing, a run records `AC-gate` "not run" with the reason naming
the file and the field (T-03), and `limen migrate --dry-run` names it (step 6.1). `criteriaRuns` is an optional record
field (version 1); a job done before this ticket has none. No file on disk changes its form.

## Risk

- A run costs a worktree and an install per tip (Decision 4): seconds to minutes of CPU on the seat beside the next
  job. It holds no job slot (Decision 7), and the start queue's load gate applies to jobs only.
- A runner lost to a reboot leaves a pending run; the sweep starts it once more, then records "not run" (Decision 9).
- systemd behaviour beyond the tests' fakes (a scope's end reaching a `setsid` child of a check) is checked on the
  seat at step 6.5 (`unmeasured` here).

## Rollback

`git revert` of the R-159 commit; `gateCommand` and `criteriaRuns` are optional and ignored by the code before it.

## Decisions

Settled by the main session under D-183 and D-186 on 2026-12-04 (`limen-rebuild-78`) from the inventory's open points
(their numbers in brackets), each the inventory's recommendation unless said otherwise; each is Adrian's to overturn.

- Decision 1 [8, 9, N7]: `gateCommand` is one string in `limits.json`, run by `sh` as `--prepare` is; it is no part of
  `limen init` (D-214, step 6.1); missing or invalid, the run records `AC-gate` as "not run" with a reason that names
  `.agents/limen/limits.json` and `gateCommand`, and `settingLines` adds `gateCommand: … sets no gateCommand …`;
  `docs/setup.md` (### Limits file) and `docs/jobs.md` describe the field and the line.
- Decision 2 [N1, 15, 35]: a run is due when a job whose record holds a `ticket` and whose role is not read-only
  (A-081's read-only roles) ends `done`, at its tip; a job with no ticket, a read-only role and a `failed` or `stopped`
  end run nothing. The terminal `set` writes `criteriaRuns`' entry for the tip as `pending` in the same write as `done`.
  A run with exit codes is final for its tip; a run with no result (never started, its runner lost, the setting
  missing) may be made again by the sweep (Decision 9) or the next `done` at that tip.
- Decision 3 [11]: `afterEnd` starts the runner as an internal registry command (`visibility: "internal"`, like
  `group advance`) through `startLimen` in a `limen-run-*` scope and awaits only its start, before `endJobScope`; the
  sweep is not the runner (300 s, fact 6).
- Decision 4 [10]: each run uses a detached worktree at the tip, made and removed by the runner under the worktree
  lock (`addDetachedWorktree`, as a review's), never the job's own worktree, which `continue`, land and prune use; the
  install a project needs belongs in its `gateCommand` (e.g. `npm ci && npm run check`).
- Decision 5 [11, N3]: the ticket's `Check` criteria run in ID order, then the gate as `AC-gate`, one after another,
  each in a scope of its own started in `launcher.ts` (T-26), so a timeout's scope end reaches what a check detached;
  `startInScope` gains an output file for that. A failing ID does not stop the run, so one run shows every failing ID.
- Decision 6 [12]: the run's environment is built from the allow-list as the engine's is (`wrapperEnvironment` with
  the job's `JOB_SETS`, then `engineEnvironment`'s removals), with a private `TMPDIR` of the run, never the finisher's
  `process.env`; tested from the wrapper's path and from `limen stop`'s.
- Decision 7 [13, 29, 30]: the default timeout is a code constant of 30 min (A-031 (3)); `[timeout: <m>m]` overrides it
  per `Check`; the gate takes the default; no upper bound. A timeout is its own result, "timed out after <m> min", and
  counts as failed. A run holds no job slot. In a workspace, the gate runs in the job's repository worktree.
- Decision 8 [14, 15, 26, N2, N5]: the record's field is `criteriaRuns`, one entry per tip: `{ tip, startedAt,
  endedAt, outcome: "pending" | "passed" | "failed" | "not run", reason, results: [{ id, command, exit, signal,
  timedOut, ms, tail, cut }] }`; `AC-gate` exists only in the runs, so R-063's validator of `criteria` is unchanged.
  The full output of each ID is a file under the job folder (not named `checks`, which R-122 uses, T-18), read like
  `result`; the record holds its last 20 lines or 4 KiB, whichever is less, with the lines and bytes cut. No output
  reaches a wake or an alert (A-008).
- Decision 9 [N4]: the sweep finds a `pending` run whose runner scope is gone (`scopeState`, E-18) and starts it once
  more; a second loss records "not run" with the reason (z. 1, T-01).
- Decision 10 [step 6.5]: `limen show <id>` prints, per tip, `criteria at <sha12>: <outcome>`, then per ID
  `<ID> exit <code> <s>s` and its tail, marked when cut with where the whole is (T-10).
- Decision 11 [23]: `deadlineSteerText` takes the record; a writing role whose record holds a `ticket` gets "Limen runs
  the checks" after "commit your work now"; other roles keep their texts; the comment at `wrapper.ts:66-69` and the
  test's `/checks/i` assertion change with it.
- Decision 12 [D-217 notes]: `templates/worker.md:31` leaves (T-09); `:33` stays, since a worker may still run tests in
  its worktree; `templates/reviewer.md:9` stays until R-162 refuses a review before the runs pass.
- Decision 13 [N6]: the plant writes `gateCommand: "true"`, so every test job that ends `done` on the plant's ticket
  runs one gate that passes; the runner's own tests use a fixture ticket with `Check` criteria.
- Decision 14 [N8, the split]: R-159 does not touch the review spawn, the wake or the reviewer's steer, so it depends
  on R-063 alone and does not conflict with R-064; R-162 takes those (D-219).

Night of 2026-12-04/05 (night run):
- Decision 15 (2026-12-05), a night default for Adrian to confirm in the morning (D-054 (2) (b)): the gate after the
  implementer's `BLOCKED` (below), `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-159.gate` →
  exit 1, with two failures. (a) `adrian-rebuild/tools/test-seat-check.mjs:3022` "F10: a literal the module copies from
  another file stands on the line its comment cites there": actual `['BOOT_ID_FILE cites src/platform/linux.ts:730',
  'DAILY_STAMP cites src/runtime/sweeping.ts:74']`, expected `[]`; the change moved the boot id's path to
  `src/platform/linux.ts:737` and `DAILY_STAMP` to `src/runtime/sweeping.ts:76`. Fix: the two comments of
  `adrian-rebuild/tools/seat-check.mjs` (`:138`, `:215`) cite the new lines, in this ticket's commit (Change 9), as
  R-153's Decision 7 and R-150's Decision 1 did; made by a fresh `rebuild-implementer` (D-220 (4)). (b)
  `test/structure.test.ts:25` "runtime remains dependency-free and TypeScript basenames stay unambiguous": 378 !== 379,
  from the untracked `src/commands/criteria.ts` of Decision 16; product tests 2933 of 2934.
- Decision 16 (2026-12-05), waiting for Adrian (`.night/questions.md`): the implementer's `BLOCKED`. It first wrote the
  command module as `src/commands/criteria.ts`, then moved it to `src/commands/criteria-run.ts`, and left the old file
  untracked, holding only `export {};`; nothing imports it. Its basename repeats the tracked `src/job/criteria.ts`, so
  the structure test of Decision 15 (b) fails while it exists. `rm` is denied to the sessions, and a workaround (`node
  -e` with `fs.rmSync`, or `git add` then `git rm -f`) is not allowed (Q-110's precedent), so the file waits for Adrian
  to remove it; then the gate runs again, then `## Agents` steps 5–7.
  Answer (2026-12-05, Adrian, Q-156 option 1): he removed the file himself; the gate then ran alone → exit 0, product
  2934 of 2934, tools 722 of 722 (`node_modules/.rebuild-review/R-159.gate`). Decision 15 (a), a night default,
  confirmed by the main session under D-183 (as R-153's Decision 7 and R-150's Decision 1), Adrian's to overturn.
- Decision 17 (2026-12-05, review round 1 `PASS` with seven notes, `review.md`), the findings to fix, by a fresh
  `rebuild-implementer` (D-220 (4)); the how is the implementer's (D-054 (2) (b)), each with a test that fails before
  its fix where it is a mechanism:
  1. Note 1: `src/job/record.ts`, the comment "The marker of a landed job:the commit" gets its space back.
  2. Note 2: `docs/jobs.md` → Criteria runs says what `isFinal` does: a run that passed or failed is final for its tip;
     a `not run` run, results or not, is made again by the next `done` at that tip.
  3. Note 3: a run the sweep marks `not run` after its runner's second loss leaves neither its worktree
     `.criteria-<id>` nor its temporary folder behind; the step that marks it removes both (or the prune takes them),
     with a test.
  4. Note 4: the sweep's grace test asserts that the pending run exists and is left as it was, so it fails if no run
     was written.
  5. Note 5: only a `done` end of a ticketed writing job reads the tip and makes a run; a `failed` or `stopped` end
     neither reads the tip nor records a side failure for it, with a test.
  6. Note 7: a parent record that cannot be read does not leave the done job without a run: its run is made anew, and
     the unreadable parent is named in its side failures, with a test.
  Rejected: note 6 (guessed: a process the job detached commits after the tip is read). The job's scope ends right
  after, and R-162's review and wake compare a run's tip with the branch's newest tip, so a later commit is caught
  there.
