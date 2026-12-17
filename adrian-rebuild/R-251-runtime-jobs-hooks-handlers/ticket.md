<!-- PL: Ticket R-251 (etap 9, część R-082 wydzielona z R-238 przez D-275): runtime, moduły jobów, których nie wziął
R-237, hooki i pozostałe moduły `src/` nazywają swoje błędy; każda zapadka R-240 poza plikami R-082 dochodzi do zera.
Bierze 53 handlery przy `88d88f0d`, nietypowany rzut `src/runtime/wrapper.ts`, `JSON.parse` w `src/runtime/pi-api.ts`
i cztery rzutowania, uwagę R-234 (awaria poboczna zapisana raz) i punkt otwarty 4 z R-237 (krok uszkodzonego rekordu
nazywa gałąź). Stan: fakty sprawdzone ponownie przy `5cdb8b98` (17.12); napisany 16.12 przy `92767a73`, `ready`. -->

# R-251 The runtime, the job modules R-237 left, the hooks and the remaining modules name their failures
Vision: V-3

## Problem

- T-01 (`taste.md`, with D-269 (2)'s dated form): the scan counts "every catch clause and every rejection handler
  (`.catch(h)`, `.then(_, h)`) that can end without a throw, outside `bestEffort` and outside an explicit absence
  check". T-27 (2): "Only `as const` is free"; data from outside becomes a typed value only in `src/boundary.ts`.
- D-269, quoted from `plan.md`: (3) "Each part lowers the baselines of the sites it removes; R-082 asserts zero"; (5)
  open points 7, 10 and 11 (the codes named by the session, `docs/commands.md` in the commit, the failures that no
  longer pass silently in `outcome.md`).
- D-275 (1): "R-251 (M, `delegated`, `night`) every site of `src/runtime/`, `src/job/`, `hook/` and the rest of `src/`
  outside the other parts and R-082's files, so it depends on R-237, R-238, R-249 and R-250"; (2) "R-234's (side
  failures recorded once, `hook/steering.ts` and `src/job/record.ts`) to R-251".
- The notes this ticket takes:
  - R-234 `review.md` → Round 2, notes 1 and 2; R-234 `outcome.md` → Open point 3 (D-092; T-01), moved from R-238 by
    D-275 (2): "a side failure can be recorded more than once. The steering hook's timer adds a kept failure on every
    walk with no check for a repeat, so a failure that lasts while no Pi event comes grows its list without bound and
    `keepFailures` drains the copies one at a time (`hook/steering.ts`); two `keepFailures` calls at once may record
    one failure twice, if Pi runs the `tool_result` handlers of parallel tool calls at once (unchecked); and
    `recordSideFailure` (`src/job/record.ts`) writes the record before the log line, so each retry of a failed log
    append adds the failure to `sideFailures` again. R-238 keeps one entry per failure, drains in one pass and records a
    failure once, each with a test that fails before it."
  - R-237 `outcome.md` → Open point 4 (review round 1, note 6), for the ticket that next edits that part: "The step
    names worktrees only: a job whose worktree is gone while its branch `limen/<id>` still holds work gets 'git's
    worktree list names no worktree of job <id>', with no branch named, Change 1's words rather than D-269 (4) (b)'s
    'the worktree and the branch that hold the work' … Naming such a branch is one more read of git in `damageStep`."
- R-236's forms for a handler (R-237 Change 5): "(a) a rethrow, (b) an explicit condition …, or (c) a side channel
  through `bestEffort` with a sink of R-234 Decision 1".
- At `88d88f0d`:
  - `THROWLESS_HANDLERS`: `src/runtime/sweeping.ts` 7, `foreign-work.ts` 4, `pi-api.ts` 2, `research-step.ts` 2,
    `resuming.ts` 2, `launcher.ts` 1, `queue-diagnosis.ts` 1, `reap.ts` 1, `wrapper.ts` 1; `src/job/migration.ts` 5,
    `criteria-runs.ts` 4, `group-control.ts` 3, `read-only.ts` 3, `land-conditions.ts` 2, `result.ts` 2,
    `group-rounds.ts` 1, `landing.ts` 1, `reference.ts` 1, `statistics.ts` 1, `steer-inbox.ts` 1, `usage.ts` 1;
    `hook/communication.ts` 2, `hook/statusline.ts` 1; `src/main.ts` 2, `src/operation.ts` 1, `src/parser.ts` 1 (53).
  - `throw new Error(`: `src/runtime/wrapper.ts` 1; `JSON.parse`: `src/runtime/pi-api.ts` 1; casts: `src/job/job.ts` 2,
    `src/job/group-cabinet.ts` 1, `src/runtime/stream.ts` 1.
  - `src/main.ts` and `src/runtime/sweeping.ts` have no test file of their own.
- At `5cdb8b98` (R-250's commit; checked by `limen-rebuild-126` before the start, as `plan.md` → `## State` asks):
  `THROWLESS_HANDLERS` holds only this ticket's files, 50 handlers: R-250 removed the three `whenAbsent` sites of
  `src/job/migration.ts` (2 left) and folded `ownerOf` of `src/runtime/foreign-work.ts` into `unlessMissing`
  (`src/system-error.ts`; its 4 counted sites stay); `JSON_PARSE` is 0, so `src/runtime/pi-api.ts` holds no `JSON.parse`;
  `UNTYPED_THROWS` is 1 (`src/runtime/wrapper.ts`); `CASTS.runtime` is 5, the scan's listing names them. R-250 added
  `unlessMissing`, the one function that reads a missing path as none (its T-25 scan in `test/structure.test.ts`), and
  `isSystemError` (`src/system-error.ts`), which tells a system error from Node's coded defects.

## Change

1. **Handlers.** Each counted handler of these files takes one of R-236's forms; `outcome.md` gives each its form and
   reason and names every failure that no longer passes silently.
2. **The other ratchets.** The throw of `src/runtime/wrapper.ts` becomes Limen's error with a class by T-02 and a code
   (its `CODE:` test, `docs/commands.md`); the parse of `src/runtime/pi-api.ts` reads through a validator of
   `src/boundary.ts`; each cast becomes a validator's value, a type guard or a typed value.
3. **Side failures recorded once (R-234's note).** The steering hook keeps one entry per failure and drains them in one
   pass; `recordSideFailure` records a failure once whatever the log append does; each with a test that fails before it.
4. **The damage step names the branch (R-237's open point 4).** A job whose worktree is gone while its branch holds work
   gets the branch named in the step (D-269 (4) (b)).
5. **Ratchets at their end outside R-082's files.** `THROWLESS_HANDLERS` keeps no entry outside `src/picture/frontmatter.ts`
   (none if it holds none), and `UNTYPED_THROWS`, `JSON_PARSE` and `CASTS.runtime` count only R-082's sites (`src/outcome.ts`,
   `src/operation.ts`, `src/picture/frontmatter.ts`); `outcome.md` lists what is left for R-082.
6. **Tests**, each failing at the commit this ticket starts from, for every changed mechanism.

## Out of scope

- R-082's files and the lint configuration; R-237's open point 2 (the step's git read once per read of a damaged
  record), a cost only while a record is damaged.

## Acceptance

- AC-1: `node --test test/structure.test.ts test/registry.test.ts` → exit 0.
- AC-2: `node --test test/runtime/foreign-work.test.ts test/runtime/pi-api.test.ts test/runtime/research-step.test.ts test/runtime/resuming.test.ts test/runtime/launcher.test.ts test/runtime/queue-diagnosis.test.ts test/runtime/reap.test.ts test/runtime/wrapper.test.ts test/cli/seat-sweep.test.ts` → exit 0.
- AC-3: `node --test test/job/migration.test.ts test/job/criteria-runs.test.ts test/job/group-control.test.ts test/job/read-only.test.ts test/job/land-conditions.test.ts test/job/result.test.ts test/job/group-rounds.test.ts test/job/landing.test.ts test/job/reference.test.ts test/job/statistics.test.ts test/job/steer-inbox.test.ts test/job/usage.test.ts test/job/record.test.ts` → exit 0.
- AC-4: `node --test test/hook/communication.test.ts test/hook/statusline.test.ts test/hook/steering.test.ts test/operation.test.ts test/parser.test.ts` → exit 0.
- AC-5: `git grep -n -e 'throw new Error(' -- src/runtime` → exit 1.
- AC-6: `npx tsc --noEmit` → exit 0.
- AC-7: `npx biome check --error-on-warnings src hook test` → exit 0.
- AC-8 (judgment): each handler's form and reason in `outcome.md` follows R-236's forms; the ratchets count only R-082's
  sites; a side failure is recorded once.

## Migration

None: no on-disk format changes.

## Risk

- A runtime path that went on past a failure now stops on it; `outcome.md` names each, and the seat's runs of 9.2 and
  9.3 exercise them.

## Rollback

`git revert $(git log --format=%H --grep='^R-251:' adrian-rebuild --)`.

## Decisions
