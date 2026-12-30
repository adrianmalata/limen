<!-- PL: Ticket R-280 (etap 11, a1.1.1, znalezisko A-127, D-313): gdy dwa `limen group start` tego samego ticketu biegną naraz,
drugi może dostać odmowę `GROUP_RUN_LIVE`, bo uruchomienie zapisane przez pierwszy bierze za wcześniejsze. Po zmianie
kończy się, jak powinien, kodem `STATE_CHANGED` z tym samym poleceniem w `next`. Stan: napisany 30.12 przez
`limen-rebuild-139`, gotowy. -->

# R-280 A group start takes no open run for a prior one
Vision: V-1

## Problem

- A-127 (medium, `audit.md`; Decision: "fix — R-280 (D-313)"): the test "two concurrent activations by the coordinator
  start one roster in one group folder, …" (`test/cli/group.test.ts`) failed with `GROUP_RUN_LIVE, ok` in five of the 62 runs
  of the check on GitHub's runner from 2026-12-20 18:10 UTC to 2026-12-30 (`50661271447`, `50662237046`, `50674465525`,
  `50881456198`, `52800500816`), never on the laptop.
- The cause: `validateGroupStart` (`src/job/group-control.ts`) lists the feature's runs twice. The first list, inside
  `view.hold`, decides that no run is open. The second gives `assertPriorRunsEnded` the runs whose members must be over. A
  run that another start wrote between the two is open and its team jobs run, so the second list takes it for a prior run
  and the start is refused (exit 1, "is not over; run limen group status …").
- What should happen is T-38 (2), as the test's comment says: "a start that found no run, while the other wrote one first,
  writes nothing and exits 3". The runner reads the held fact again under the groups lock and ends the start in
  `STATE_CHANGED`, whose `next` is the same command, which then goes on with the open run.
- A prior run is one that was stopped or closed: only then does a start make a new run at all, since an open one is the
  run the start goes on with.
- D-313 (settled by the session): fixed in stage 11, before `main` moves.

## Change

1. `src/job/group-control.ts`: the runs whose members `validateGroupStart` requires to be over are the feature's stopped or
   closed runs alone. An open run that the second list finds was written since the held fact was read, and the re-check
   under the lock answers it. A comment says so. The refusal of a stopped or closed run with a live member stays.
2. A test written first that fails before the change, with no wait for time and no retry (T-31): a run of the feature,
   open and with a live member, appears after the start's first list and before its second, by a means the test controls
   (for example a FIFO as the `run.json` of an older, closed run, as R-279's `heldRead` in `test/job/group-events.test.ts`
   holds a read); the start ends in `STATE_CHANGED` with its own command as `next`, and the groups folder holds no run of
   its own. The test cannot hang when it fails.
3. The existing test of two concurrent activations stays as it is; its expectation is right.

## Out of scope

- The runner (`src/operation.ts`), the lock, the launch of the teams and `limen group close`'s own `GROUP_RUN_LIVE`.
- Two other tests that failed on GitHub's runner (`test/cli/ask.test.ts`, `test/hook/wake.test.ts`; D-313 (4)).

## Acceptance

- AC-1: `node --test test/cli/group.test.ts` → exit 0.
- AC-2: `node --test test/job/group-events.test.ts test/hook/group-peer.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings src test` → exit 0.
- AC-5 (judgment): the new test fails before the change with `GROUP_RUN_LIVE` alone and cannot hang when it fails; a stopped
  or closed run with a live member still refuses a start, and a test shows it; no order of two starts ends in
  `GROUP_RUN_LIVE` for the other's open run.

## Migration

None: no format changes.

## Risk

- A run that is open in the second list and that the re-check does not see as changed: none, since the held fact is the id
  of the feature's newest open run, read again under the lock that every new run is written under.

## Rollback

`git revert $(git log --format=%H --grep='^R-280:' limen-a1.1.0 --)`.

## Decisions
