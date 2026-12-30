<!-- PL: Ticket R-279 (etap 11, a1.1.1, znalezisko A-126, D-312): gdy job zespołu grupy czeka na koniec swojego workera,
jego hak czyta najpierw kolejkę zdarzeń, a potem zmiany stanu, więc koniec workera zapisany między tymi odczytami znika
mu z oczu i job zespołu kończy się bez niego. Poprawka odwraca kolejność odczytów. Stan: napisany 30.12 przez
`limen-rebuild-139`, gotowy. -->

# R-279 The hold reads the unshared changes before the queued events
Vision: V-3

## Problem

- A-126 (high, `audit.md`; Decision: "fix — R-279 (D-312)"): the check on GitHub's runner for R-277's commit
  (`52783129871`) failed in one test, "a team's job with a worker allowance gets each worker's end once, the last after
  its run would have ended, and runs no wait" (`test/hook/group-peer.test.ts`): the team's job never got its second
  worker's end, whose receipt stayed `queued 0`.
- The cause: `holdPending` (`src/job/group-events.ts`) awaits `eligibleEvents` first and `lifecycleChanges` after it. A
  member's end is an unshared change until a sweep has queued its event, and a queued event from then on. When the sweep
  runs between the two reads, the first has not seen the event and the second no longer sees the change, so the answer is
  `held: false`. `heldBatch` (`hook/group-peer.ts`) has read by then that no worker runs, returns nothing, and the team's
  job ends. The sweep comes from another process: the worker's own finisher calls `syncLifecycle` right after it wrote
  the terminal record (`src/job/finalize.ts`).
- Reproduced without timing on 2026-12-30: with the read of one event held on a FIFO while `syncLifecycle` ran,
  `holdPending` gave `{ held: false, findings: [] }`, and the receipt of the worker's end was in the folder.
- `batchPending` in the same file reads the changes first and the events after, which misses nothing: the sweep clears a
  change only once its event is queued (`finishLifecycle` writes the marker without the event last), so a change that the
  first read no longer finds is an event the second read finds.
- D-312 (settled by the session): fixed in stage 11, before `main` moves.

## Change

1. `src/job/group-events.ts`: `holdPending` reads `lifecycleChanges` before `eligibleEvents`. Its comment says why this
   order: a sweep moves a member's end from the one to the other, so the other order can miss it. No other behaviour
   changes.
2. `test/job/group-events.test.ts`: a test written first that fails before the change, with no wait for time (T-31). It
   holds the look inside its read of the queued events (a FIFO as an event's file, whose opening for writing returns only
   once the look opened it for reading), lets `syncLifecycle` share a worker's end meanwhile, then completes the event,
   and expects `held: true`.

## Out of scope

- `heldBatch`, `batchPending`, `acceptBatch`, the sweep and the lock.
- The failed test itself, whose expectation is right.
- Any retry or longer wait in a test (z. 17).

## Acceptance

- AC-1: `node --test test/job/group-events.test.ts` → exit 0.
- AC-2: `node --test test/hook/group-peer.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src test` → exit 0.
- AC-5 (judgment): the new test fails before the change for `held` alone and cannot hang when it fails; no order of a
  sweep and a look is left in which `holdPending` misses a member's end that was recorded before the look began.

## Migration

None: no format changes.

## Risk

- A look may now answer `held: true` for a change that a sweep shares before `acceptBatch` takes the lock; the delivery
  then takes the queued event, or the next look finds nothing waiting. Neither loses or repeats an end.
- The final proof on a slow machine is GitHub's run for this ticket's commit; a failure there goes to Adrian (z. 1).

## Rollback

`git revert $(git log --format=%H --grep='^R-279:' limen-a1.1.0 --)`.

## Decisions
