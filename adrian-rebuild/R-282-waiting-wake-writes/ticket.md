<!-- PL: Ticket R-282 (etap 11, a1.1.2, znalezisko A-129, D-316): na każde czekające powiadomienie hak koordynatora co pół
sekundy zapisuje z wymuszeniem na dysk znak życia i ponawia zapis znacznika Herdr. Po zmianie znak życia powstaje co 10 s,
a istniejący znacznik niczego nie zapisuje. Stan: napisany 31.12 przez `limen-rebuild-141`, gotowy. -->

# R-282 A waiting wake costs a sweep no write to the disk
Vision: V-3

## Problem

- A-129 (medium, `audit.md`; Decision: "fix — R-282 (D-316)"): for each wake in flight, every sweep of the coordinator's hook,
  every 500 ms and after each event, makes two synchronous writes with `fsync` of the file and of its folder
  (`atomicWriteSync`, `src/atomic-write.ts`), so Pi's process stands still while the disk is busy with the jobs' tests.
- The first is the claim's heartbeat: `refreshPendingClaims` (`hook/wake.ts`) calls `refreshClaim` in each sweep, while a
  claim reads stale only after `CLAIM_STALE_MS`, 30 s (`src/job/wake-delivery.ts`).
- The second is a marker that exists already: `observe` calls `notifyHerdr` while the wake is owed, and `claimMarker`
  writes and syncs a temporary file before the exclusive link answers `EEXIST`.
- Measured on the laptop, 265 small job records, 12 wakes in flight, three writers that sync 1 MiB each without a pause,
  R-281's change in place: the longest block 178 ms, against 5 ms with both writes left out in a prototype; the footer's
  reads took 1.4 s against 1.0 s. With no wake in flight they take 1.0 s.
- D-316 (settled by the session under D-183 and D-186): fixed in stage 11, in a1.1.2 with R-281.

## Change

1. `hook/wake.ts`: the heartbeats of the claims in flight are written at most once in a third of `CLAIM_STALE_MS` (10 s), derived
   from that constant, so two late beats still leave a claim fresh. The beat of a new claim, written as it becomes pending,
   stays, and a new session's first sweep starts the pace anew.
2. `src/job/wake-delivery.ts`, `claimMarker`: a marker that exists answers `false` with no write. The exclusive write
   stays the decision between two processes, so a marker is still taken once.
3. Tests written first that fail before the change, with no wait for time as the proof and no threshold of time or CPU
   (T-31): over further sweeps with a wake in flight the claim's `live` file stays the same file, shown for example by its
   inode or its modification time; an existing marker answers `false` in a folder that takes no write; and a claim whose beat
   is due is beaten again, on a time the test controls (for example the file's or the mocked clock's), before it could read stale.

## Out of scope

- The sweep's pace, the watch, the reads of the settled jobs and of the status line (RM-03).
- What makes a claim stale, the attempts, the receipts, and the group's and the steering's claims.

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts` → exit 0.
- AC-2: `node --test test/job/wake-delivery.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings hook src test` → exit 0.
- AC-5 (judgment): a sweep that sends nothing new and whose beats are not due writes nothing for a wake in flight; no claim of a
  live session can read stale because of the new pace, also when a sweep comes late by several seconds; a marker is still
  taken by exactly one process; the new tests fail before the change for the reason of A-129 alone.

## Migration

None: no format changes.

## Risk

- A coordinator's process that stands still for over 20 s after a beat lets another session recover its claim, which today takes
  30 s; the attempt's count and the resend after it are as before. R-281 removes the known cause of such a stand.

## Rollback

`git revert $(git log --format=%H --grep='^R-282:' limen-a1.1.0 --)`.

## Decisions
