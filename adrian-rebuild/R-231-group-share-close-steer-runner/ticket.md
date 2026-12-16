<!-- PL: Ticket R-231 (etap 9, część R-082 według D-269): polecenia `group share`, `group close` i `steer` przechodzą
przez wspólny runner T-38 (najpierw `validate`, który tylko czyta i odmawia z typem, potem `apply`, który pod blokadą
sprawdza ponownie fakty i zapisuje), a ich odmowy, rzucane dziś zwykłym `Error`, dostają kody zadeklarowane w rejestrze
z testami `CODE:`. Pliki grup (zdarzenia, znacznik cyklu życia, potwierdzenia, szafka) czytają się przez walidatory
modułu granicy zamiast `JSON.parse` z rzutowaniem. Stan: napisany 16.12 przy `29a404c3` (szkic z 15.12
przy `ac61a53e`, sprawdzony po R-226 i R-233). -->

# R-231 `group share`, `group close` and `steer` go through the runner, and the group files pass validators
Vision: V-1

## Problem

- T-38 (`taste.md`): every change command checks all its conditions before its first write, re-reads under a lock the
  facts it relied on and refuses with a typed error that leaves the state as it was; T-01: refusals are typed errors
  with an ID; T-27 (2): "data from outside … goes only through one boundary parsing module with hand-written validators
  per schema …; the result is a typed value or a typed error with the file, the field and the expectation"; "Only
  `as const` is free".
- D-070 and the note N1 of `## Tickets` (`plan.md:4868`): "R-082 (D-070): it brings the ratchet of T-38's shape to
  zero: every change command without `movedBy` follows `validate` then `apply`, and its refusals are typed."
- D-269, quoted from `plan.md`: (1) the R-082 inventory's R-225–R-239 "with its titles, scopes and dependencies, each
  also on R-240"; (5) "The inventory's technical choices §4 1–9 stand as recommended". The inventory's §4 item 8: "one
  domain operation per command in its existing module (`github-claims.ts`, `group-events.ts`, `steer-delivery.ts`, …)
  through `operationHandler`, refusals in `validate`, as R-092/R-103/R-206 did"; §6: "a refusal of each converted
  command leaves the snapshot identical; a race test gives exit 3".
- `evidence/inventories/R-082.md` §7, row R-231: "`src/commands/group.ts`, `steer.ts`, `group-events.ts` (3 throws, 5
  parses, casts, 7 handlers), `group-cabinet.ts`, `group-control.ts` (2), `steer-delivery.ts` (4), `steer-inbox.ts`";
  N1 (3 commands); no dependency but R-240.
- At `ac61a53e`:
  - `test/structure.test.ts`'s `OUTSIDE_RUNNER` lists eleven change commands, `group close`, `group share` and `steer`
    among them.
  - `src/commands/group.ts:48` (`groupShareCommand`) and `:72` (`groupCloseCommand`) and `src/commands/steer.ts:7`
    (`steerCommand`) are plain functions, while `group start`, `advance`, `status`, `stop` and `land` are
    `operationHandler`s whose domain functions call `runOperation({ validate, apply })` (`src/operation.ts:65-70`,
    `:221`; `stopGroup`, `src/job/group-control.ts:638`).
  - `shareFinding` (`src/job/group-control.ts:602`) calls `shareEvent` (`src/job/group-events.ts:63`), which throws
    three plain errors (`:70` the finding's length, `:75` a closed group, `:78` a team not in the roster) and writes the
    event.
  - `closeGroup` (`src/job/group-control.ts:778`) checks the members and writes `run.json` inside the group's launch
    lock (`groupLock(…, "wait")`), refusing with two plain errors (`:789` a member not over, `:796` a member worktree
    with uncommitted work).
  - `steerJobs` (`src/job/steer-delivery.ts`) throws four plain errors (an empty message; a job not `running`; a job
    whose process group is gone; a hook not ready within `READY_WAIT_MS`, 2 s) and writes the envelope through
    `enqueueSteer` (`src/job/steer-inbox.ts`), which throws a plain error for a full inbox (`:52`).
  - `JSON.parse` with a cast reads the group's files in `src/job/group-events.ts` (`:102` the events, `:137` the
    lifecycle marker, with `.catch(() => '""')` for a missing one, `:189`, `:430` and `:450` the receipts) and
    `src/job/group-cabinet.ts:305`.
  - The registry declares `refuses` of `steer` (`src/registry.ts:519`: `IN_PROJECT`, `COORDINATOR_ONLY`, `JOB_WORD`,
    `STEER_REVIEWER`), `group share` (`:1568`: `SELECTED_GROUP`, `MODULE_SWITCH`) and `group close` (`:1613`, also
    `GROUP_COORDINATOR_ONLY`).
  - `THROWLESS_HANDLERS` counts 7 handlers in `group-events.ts`, 1 in `group-cabinet.ts`, 3 in `group-control.ts` and
    2 in `steer-inbox.ts`.

## Change

1. **The three commands on the runner.** `group share`, `group close` and `steer` become `operationHandler`s whose
   domain functions (`shareFinding`/`shareEvent`, `closeGroup`, `steerJobs`) run `runOperation`: `validate` reads and
   refuses, and holds each fact `apply` relies on (the group open, the team in the roster, every member over and its
   worktree clean, the job `running` with a live process group and a ready inbox); `apply` takes the lock that guards
   the write (the group's launch lock for share and close, the job's inbox for steer), re-reads the held facts and
   writes the event, `run.json` or the envelope. A fact that changed in between ends with `STATE_CHANGED` (exit 3) and
   writes nothing. `OUTSIDE_RUNNER` loses the three.
2. **Typed refusals.** Each plain error above becomes a typed error with a code that names the failure, class by T-02
   (a wrong finding length is a usage error; a closed group, a team not in the roster, a member not over or with
   uncommitted work, a job not running, a hook not ready are refusals; a full inbox, which empties as the job reads it,
   is transient), with the `next` its message names when that is a Limen command with its values (`limen group stop
   <id>` after a live member). Each new refused or usage code joins its entry's `refuses` in `src/registry.ts`.
3. **The group files through validators.** The six `JSON.parse` reads of Problem go through validators of
   `src/boundary.ts`, one per schema (an event, the lifecycle marker, a receipt, the cabinet's file); a file that does
   not read ends with `BAD_DATA` naming the file and the field. The marker's absence is an explicit missing-path
   condition, not `.catch(() => '""')`. A cast these reads no longer need goes.
4. **Handlers.** A handler of these files that can end without a throw either tests an absence (D-269 (2)) or
   rethrows; one that must swallow stays with its reason for R-082's exception list.
5. **Tests.** For each new code a test named `CODE: …` that runs the command and compares the shared snapshot before
   and after (T-38's Check); for each converted command one test where a held fact changes between `validate` and
   `apply` and the command exits 3 with `STATE_CHANGED` and writes nothing; a damaged event file and a damaged receipt
   each give `BAD_DATA` naming the file and the field. Each test of a mechanism fails at the commit this ticket starts
   from. The tests that run `limen steer` go to a new file, `test/cli/steer.test.ts`, as T-29 (1) places a
   command's tests.
6. The ratchets of `test/structure.test.ts` and `test/registry.test.ts` fall by the sites removed, in this commit
   (`UNTYPED_THROWS`, `JSON_PARSE`, `CASTS`, `THROWLESS_HANDLERS`, `OUTSIDE_RUNNER`; R-240 Change 1, 2); none rises.

## Out of scope

- `github connect`, `deliver`, `disconnect` and `resolve` (R-230); `init`, `workspace init`, `ticket new` and `migrate`
  (R-232); the codes without a `CODE:` test and the snapshot scan's list beyond the codes this ticket adds (R-239).
- What a share, a close or a steer does once it passes: the event's text, the delivery at the team's turn end (R-221),
  the steering hook.

## Acceptance

- AC-1: `node --test test/cli/group.test.ts test/cli/steer.test.ts test/job/group-events.test.ts test/job/group-cabinet.test.ts test/job/group-control.test.ts test/job/steer-delivery.test.ts test/job/steer-inbox.test.ts test/boundary.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-3: `git grep -n -e 'throw new Error(' -e 'JSON.parse' -- src/job/group-events.ts src/job/group-cabinet.ts src/job/group-control.ts src/job/steer-delivery.ts src/job/steer-inbox.ts` → exit 1.
- AC-4: `npx tsc --noEmit` → exit 0.
- AC-5: `npx biome check --error-on-warnings src test` → exit 0.
- AC-6 (judgment): every new test of Change 5 fails at the commit this ticket starts from (the main session's
  `fails-before.mjs` run in `outcome.md` → `## Fails before`); each command's `validate` writes nothing and each
  refusal leaves the snapshot identical; every new code stands in `outcome.md` with its class and its site.

## Migration

None: the group's files are read in the shape Limen writes them; no command, flag or file name changes. Three
commands' refusals move from `UNTYPED` to their own codes, and a damaged group file from an internal or untyped
failure to `BAD_DATA`.

## Risk

- `group close` checks its members inside the launch lock today; the runner's `validate` reads them before the lock,
  so `apply` must hold the same facts again under the lock, or a member launched in between would be closed over.
- A steer's 2-second wait for the hook's ready mark runs in `validate`, which may wait but writes nothing.

## Rollback

`git revert $(git log --format=%H --grep='^R-231:' adrian-rebuild --)`.

## Decisions

1. 2026-12-16 (night run of D-273; review round 1, `review.md`, the finding to fix by protocol step 6; settled under
   D-183 and D-186 from T-02 and T-38, Adrian's to overturn): note 1. A job whose steer entry numbers up to
   `LAST_NUMBER` are taken never takes another steer, since delivered and rejected entries keep their numbers, so
   `STEER_INBOX_FULL` is no transient failure (T-02: class 3 is "safe to retry") but a refusal, class `refused`, exit 1,
   `next` null (no command frees a number), its message saying that no steer can reach the job any more. By T-38 (1) a
   refusal arises only in `validate`: steer's validate reads, without writing, whether the job has a free number, holds
   that fact and refuses `STEER_INBOX_FULL` when it has none; apply's re-read under the job's lock ends a number taken
   in between in `STATE_CHANGED`. `enqueueSteer`, which the wrapper's and the research run's deadline notices also call,
   keeps its own `STEER_INBOX_FULL` refusal for them, raised before its first write (its `mkdir`); one read of the
   highest number serves both. `steer`'s `refuses` in `src/registry.ts` declares the code. The `STEER_INBOX_FULL:` test
   of `test/cli/steer.test.ts` expects exit 1 and the snapshot identical, and fails at `e46186d6`. A fresh implementer
   makes the fix in round 2; no other behaviour of round 1 changes. `outcome.md` is updated: the codes table (class,
   sites), What was done, Proof, a deviation for the ready mark's read through `view.text` (review note 4: a read
   failure other than a missing file is now named, not taken for "not ready"; a mark of whitespace counts as ready,
   while the hook writes `1\n`, `hook/steering.ts:129`), and the open points (the full inbox's point goes; the run
   file's remaining cast `as GroupRun` in `src/job/group-cabinet.ts` is left for R-082's zero `CASTS` ratchet, review
   note 2). Unchanged with reasons in `review.md`: notes 2 and 3.
