<!-- PL: Ticket R-205 (etap 8, część podziału R-077 według D-254 (1)): `limen group land <id grupy>` tworzy job bez
modelu na gałęzi `limen/<nowe id>` w czubku gałęzi zadania końcowego grupy; job jest `done` od razu, więc Limen
uruchamia jego kryteria, recenzja idzie jak dla każdego joba, a scala go zwykłe `limen land`. Rekord joba nazywa
grupę w nowym, opcjonalnym polu, a run grupy zapisuje id joba, które `group close` pokazuje. Stan: napisany 10.12 przy
`a5159e5c`; po rundzie 1 recenzji (PASS) poprawka odmowy `land` po FAIL recenzji joba lądowania (Decision 5) i
sprostowany Rollback (Decision 4). -->

# R-205 `limen group land` makes a model-free job at the final result's tip, which checks and review pass like any job

## Problem

- A-045 (`audit.md`, Decision, the groups part): "Groups: `limen group land` creates a model-free job at the
  integration branch tip, which passes checks (A-031) and review (V2) like any job." A-075 (Decision): "rejected
  (compliant) — Group rounds advance in code under a deadline; group landing inherits A-012, A-013 and A-045."
- T-35 (2): the group's one final result lands at "the integration tip"; T-26 (2): land is the one merging command.
- A-029, R-203 (`done`): `limen land` refuses a job whose record names a group (`LAND_IN_GROUP`), so a group's work
  has no way to land until this ticket; `docs/groups.md:103` (`:101` at `a5159e5c`, before R-204's two lines) says
  the module stays off until it exists.
- D-254 (1) (plan, settled under D-183): "R-205 (M, after R-203) `limen group land` makes a model-free job at the final
  result's tip, which checks and review pass like any job (A-045, A-075)"; (2): "`limen group land <group id>` prints
  the new job's id, its `next` the spawn of that job's review, and land stays the one merging command (A-012, T-26
  (2))"; (3), from `evidence/inventories/R-077.md` §4(b)3: "the group land job a role of its own with no engine, `done`
  at creation, on `limen/<new id>` at the final team's tip". 4(b)3 in full: record "a role of its own in `roles.ts`
  (module `group`, no tools, no route, no engine)"; state "`done` at creation through the record's transition"; branch
  "`limen/<new id>` at the final team's branch tip"; criteria "copied from `main`'s ticket (A-031 (2))"; checks "started
  by `dueRun`/`startPendingRun`"; review "through `limen spawn <ticket>`'s reviewer (R-181)"; merge "`limen land <id>`";
  "The record names the group id in a new optional field (D-079) so that `group close` can follow it."
- D-079: a record field added after a format is optional and absent in older records.
- Facts at `a5159e5c`:
  1. `src/runtime/roles.ts:40-52` `JOB_ROLES`: `coordinator` (a group's team) and `group-member`, both `module:
     "group"`, `WRITES`; no model-free role exists.
  2. `src/job/criteria-runs.ts:100-122` `dueRun`: a run is due only for a record with a ticket, a role whose
     `readOnly` is `false`, and a branch; `:148-159` `startPendingRun` starts `limen criteria <id>` in the run's scope.
     `src/job/finalize.ts:225-237` (`dueEnd`) asks `dueRun` for an end that is `done`; `finalizeJob` (`:128`) is the
     one terminal transition, which `limen stop --done` (R-186) also takes (`requestedEnd`, `:79`).
  3. `src/job/creation.ts:129` `createJob`: the complete starting record, state `starting`, in a creation folder one
     rename makes the job's; `NewJob` (`:62-108`) carries the ticket's `criteria` (R-063) as spawn records them.
  4. `src/job/group-rounds.ts:228-239` `groupResult`: the final result is the first job of a round named `final`
     (`roundJobs(run, last)[0]`); with no `final` round there is no final result, only each team's result.
     `GroupRun` (`src/job/group-cabinet.ts:27-55`): `finishedAt` once the last round ended, `closed`, `members`.
  5. `src/job/land-conditions.ts:445-457` `reviewOfTip`: a review is spawned by the ticket's number, `limen spawn
     reviewer <number> --head <tip>`, and "reviews the branch of the ticket's newest finished worker with unlanded
     work".
  6. `src/registry.ts:1542-1553`: `group close`, `change`, `public`, refusals `SELECTED_GROUP`, `MODULE_SWITCH` and
     `GROUP_LEAD_ONLY`; `leadGroup` (`src/job/group-control.ts`) refuses a member.
  7. R-203 (`src/job/landing.ts`, `mergeChecks`): land refuses a record whose `group` is set, so the land job's
     `group` stays null.

## Change

1. **Role** (`src/runtime/roles.ts`): `group-land`, module `group`, no tools, `readOnly: false` (it holds a tip of
   its own, so `dueRun` makes its run), no route and no engine; no prompt file, since no engine starts.
2. **Command** (`src/registry.ts`, an operation in `src/job/` on the T-38 runner): `limen group land <group id>`,
   `change`, `public`, module `group`.
   - Validate refuses, each typed with its code and nothing written: the module off; a member (`GROUP_LEAD_ONLY`, as
     `leadGroup`); a run not finished (`finishedAt` unset) or closed; a run with no final result, that is no `final`
     round or a final job that is not `done` with a branch and a base (a code of its own naming the run's rounds).
   - A run that records a land job already: it prints that job's id and its `next` again, writes nothing, exit 0.
   - Apply, under the jobs lock: creates the job (`createJob`) with role `group-land`, the run's ticket with the
     criteria and the published copy's commit as a spawn records them (A-031 (2)), branch `limen/<new id>` made at
     the final job's branch tip with no worktree, the final job's `base`, `group` null and the new field `landsGroup`
     (the run's id); then the done transition (`finalizeJob`) writes its criteria run and starts its runner, as any
     done job's end does; then `run.json` records `landJob` (the new id).
   - Output: the final line's text names the new job and its tip; `next` is the review of that tip (`reviewOfTip`'s
     form, `limen spawn reviewer <number> --head <tip>`).
3. **Review and land** take the job as any done job of its ticket: the reviewer's spawn finds it as the ticket's
   newest finished job with unlanded work (fact 5), and `limen land <id>` lands it by land's conditions (A-012, A-013,
   A-031); land refuses it without a PASS at its tip like any job.
4. **Close** (`group close`): its output names the run's land job and its state when the run records one.
5. **Record and run** (`src/job/record.ts`, `src/job/group-cabinet.ts`): the optional `landsGroup` and `landJob`,
   absent in older ones (D-079); readers take their absence as none.
6. **Docs**: `docs/groups.md` (`:103` and the land of a group's result), `docs/commands.md` (the command, its
   refusals and its rerun).
7. **Tests** (`test/cli/group.test.ts`), each refusal named `CODE: …` and
   comparing the snapshot:
   - a finished run with a done final job: `group land` makes a `done` job of role `group-land` on `limen/<id>` at the
     final job's tip, with `landsGroup`, `group` null and a pending criteria run; it prints the id and the review spawn;
   - land of that job refuses `NO_REVIEW` (or the run's pending refusal) and, with a recorded PASS at its tip and a
     passed run, merges it;
   - the refusals of Change 2; a rerun prints the same id and writes nothing; a member's call refuses;
   - an old `run.json` and an old record with neither field read as before (migration fixture);
   - `group close` names the land job.

## Out of scope

- The lead's wake whose `next` names `group land`, the result's "Next … land it" line, and a `final` round Limen
  appends when `--rounds` lacks it: R-206.
- How the land job shows in `limen status` and the board (the inventory's open point 6, R-189's lines).
- Routes and the team role's name (R-208); prompt texts (R-077).

## Acceptance

- AC-1: `node --test test/cli/group.test.ts` → exit 0.
- AC-2: `node --test test/cli/land.test.ts test/cli/land-refusals.test.ts test/job/criteria-runs.test.ts` → exit 0.
- AC-3: `node --test test/registry.test.ts test/help.test.ts test/runtime/roles.test.ts` → exit 0.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src/registry.ts src/runtime/roles.ts src/job test/cli` → exit 0.
- AC-6: `git grep -n "not built yet" -- docs/groups.md` → exit 1 (exit 0 at `a5159e5c`).
- AC-7 (judgment): no engine starts for the land job; land is the one command that merges it; nothing written by a
  refusal.

## Migration

Optional fields only (D-079): `landsGroup` in a job record and `landJob` in `run.json`, absent in older ones, which
read as before; a fixture test reads an old run and an old record. No script.

## Risk

- The land job's branch holds the final team's commits since its base, so the review sees the final team's work only;
  earlier rounds' work is in the final team's branch only as far as that team took it (T-35 (2)).

## Rollback

`git revert $(git log --format=%H --grep='^R-205:' adrian-rebuild)`. A `run.json` written with `landJob` reads as
before the change, which ignores it; a job record written with `landsGroup` reads as bad data after the revert,
since the record's key check refuses an unknown key, so its folder is set aside as `countedRecord`'s message says
(Decision 4). While groups are off in every project (D-113) no such record exists.

## Decisions

Settled by `limen-rebuild-105` under D-183 and D-186, each Adrian's to overturn (2026-12-10):
1. The role's identifier is `group-land`, the command's own words (T-18); its record field `landsGroup` and the run's
   `landJob`.
2. A rerun on a run that records its land job prints that job and writes nothing (exit 0), as `limen abandon` does on
   an abandoned job, rather than a refusal, so a lead that lost the output gets the id again.
3. The branch is made with no worktree: the land merges outside the checkout and the review and the criteria run make
   their own trees (D-254 (3): "on `limen/<new id>` at the final team's tip").

Review round 1, by the night run (2026-12-10; `review.md` → Round 1):
4. Note 1: the Rollback's sentence that records with the new fields read as before is false for a job record, whose
   key check refuses `landsGroup` after a revert; the Rollback now says so. No code change.
5. Note 2, a finding to fix in round 2: after a FAIL review at the land job's tip, land's `REVIEW_FAILED`
   (`failedRefusal` in `src/job/land-conditions.ts`) tells the coordinator to fix the findings "in a continuation of
   job <land job>", and with the findings filed on `main` its `next` is `limen continue <land job> "Address …"`;
   `continue` refuses that job `JOB_NO_WORKTREE` with no `next`, so the refusal's step leads nowhere. Fix: when the
   writing job of the branch is a `group-land` job, the refusal's text names a new worker of the ticket, which takes
   over the land job's branch (outcome → Deviation 2), in place of the continuation, and its `next` with the findings
   filed is `limen spawn worker <ticket number>`; without them filed, `next` stays `limen show <review> --result`
   and the text names the worker spawn after it. A test in `test/cli/group.test.ts`: a FAIL review at the land job's
   tip, filed, makes land refuse `REVIEW_FAILED` with that `next`, and that `next` run as given starts a worker on the
   land job's branch; the snapshot is compared as the file's other refusal tests do. The outcome says whether the
   worker's task names the FAIL review's filed findings (R-183) as a continuation's does. Open point 1 of
   `outcome.md` is then closed.
6. Round 2's implementer found two more refusals of the same kind as Decision 5 by reading the code (`outcome.md` →
   Open points), so the night run adds them to round 2, before its review: `RUN_NOT_PASSED` after a failed criteria
   run at the land job's tip (`runRefusal` in `src/job/land-conditions.ts`, whose `next` is `limen continue <land
   job> "<instruction>"`; a land job's run that fails is the likelier way to meet it) and `REVIEW_GIVEN` on a continue
   of a reviewer of the land job's branch after a FAIL (`reviewGiven` in `src/job/continuation.ts`). Fix: every
   refusal of land and continue whose `next` or text names a continuation of a job of a role no engine runs names
   the ticket's worker spawn in its place, through round 2's `takeOver`; for `RUN_NOT_PASSED` the failed IDs'
   instruction goes in the spawn's `--note`, as the continuation's instruction does. `continue`'s `JOB_NO_WORKTREE`
   for a record of such a role gets that worker spawn as its `next` (today `null`), so a chain that reaches it from a
   path not found by reading still ends in a step. A test each, as Decision 5's: the refusal's `next` run as given
   starts a worker on the land job's branch.

Review round 2, by the night run (2026-12-11; `review.md` → Round 2), findings to fix in round 3, the last:
7. Note 1: `group close` writes `run.json` closed, then reads the land job's record for its line (Change 4) outside
   the lock; a damaged record throws `BAD_DATA` or `NOT_MIGRATED` after the write, and every rerun fails the same way.
   Fix: the land job's line never fails the close: a record that cannot be read gives a line that names the job and
   the reading's code, as a missing record gives `no record in .limen/jobs/`. A test: a run that records its land job
   whose record is damaged closes, exit 0, with that line.
8. Note 2: `RUN_NOT_PASSED`'s `next` for a land job, `limen spawn worker <ticket> --note '<instruction>'`, refuses
   `BAD_NOTE` with no `next` once the instruction passes the registry's `note-words`. Fix: the note always fits the
   limit; when the instruction would not, the note names as many failed IDs as fit, the count of the rest and the
   command that shows them all (`limen show <land job>`). A test: a failed run with more failed IDs than fit gives a
   `next` that, run as given, starts a worker on the land job's branch.
