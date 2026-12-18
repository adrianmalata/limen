<!-- PL: Ticket R-265 (etap 9, trzecia część podziału R-258 przez D-281): progi i settle kolejki startowej oraz limit
Checka w runnerze kryteriów przechodzą na zegar z R-258. Znaczniki czasu, z którymi kolejka porównuje teraz (`queued.since`,
`last-start`), pochodzą z tego samego zegara; knob `LIMEN_CRITERIA_MINUTE_MS` odchodzi; poll kolejki zostaje realny.
Decyzja 1 przenosi na zegar test łaski Checka dodany w R-264. Stan: napisany 18.12 przy `f1285a3d`, `ready`, po R-258 i
R-264. -->

# R-265 The start queue's thresholds and settle and a Check's limit run on the clock
Vision: V-9

## Problem

- D-281 split R-258 by size (inventory `evidence/inventories/R-258.md` at `f3e37a0c`, §7, part P3). This part takes
  item (1) of R-082's note in `## Tickets` for the start queue and the criteria runner: "… `LIMEN_CRITERIA_MINUTE_MS`,
  `LIMEN_START_POLL_MS`): an injectable clock in … `src/runtime/start-queue.ts` and `src/job/criteria-runs.ts` (T-31
  (3)'s artificial clock) removes them."
- The limits (inventory §1.2):
  - L7, a Check's limit: minutes × `minuteMs()` (`src/job/criteria-runs.ts:436`, minute 60 s `:53`, knob
    `LIMEN_CRITERIA_MINUTE_MS`), `endOf` `:457-477`, `settlesWithin` `:483-497`.
  - L9, the queue's thresholds: `atThresholds` (`src/runtime/start-queue.ts:183-200`) compares `Date.now()` with
    `queuedAt`, read from `queued.since`, which `new Date()` writes (`:70`, `:92`, `:98`); `diagnoseAfter` and
    `failAfter` of the seat's `start-gate.json` (30 min, 2 h).
  - L10, the queue's settle: `settleLeft` (`src/runtime/queue-reading.ts:249-252`) compares `Date.now()` with
    `last-start`, written at `start-queue.ts:360` (60 s).
- The tests (inventory §1.4 A): `test/runtime/wrapper.test.ts:148` (`failAfter` 2 ms) and `:182` (a queued job's
  timeout counts from its engine's start: waits more than 2 s in the queue by `Date.now()`, then a 2 s run, about
  4–5 s), `test/job/criteria-runs.test.ts:183` (`[timeout: 1m]` with `LIMEN_CRITERIA_MINUTE_MS` 1000), and
  `test/runtime/start-queue.test.ts`, whose back-dated `since` drives L9 with no wait (`:53-67`).

## Change

1. **L7**: a Check's limit and its settle run on the criteria runner's clock (R-258's `Clock`); the minute is 60 s;
   `LIMEN_CRITERIA_MINUTE_MS` becomes a `removed` name whose replacement is the clock.
2. **L9 and L10**: the queue compares the clock's now with stamps the same clock wrote: `queued.since` and
   `last-start` come from the clock, so on a frozen clock a threshold or the settle passes only by an advance. Calendar
   stamps elsewhere (record times, job ids, log lines) stay on `Date`.
3. **The tests**: `wrapper.test.ts:182` advances past the queue's wait while the gate holds, opens it, and the job is
   not timed out until the clock passes its limit from the engine's start; `wrapper.test.ts:148` advances past
   `failAfter` at its seat value; `criteria-runs.test.ts:183` advances past one minute;
   `start-queue.test.ts`'s back-dated `since` back-dates from the clock's now (inventory §8 5). What `limen seat
   queue` and the wake's "Start queue: waited …" (`test/hook/wake.test.ts`) show stays right: `outcome.md` names
   the line each reads its time from.

## Out of scope

- The queue's poll (L8) stays a real poll with `LIMEN_START_POLL_MS` (D-281 (2)).
- The criteria runner's grace (L5): R-264 (its Decision 2). M1–M6 and the scan: R-266.
- The other stamps compared with now (the runner start grace, the startup grace, the seat ring, the retire, the quota
  resume): their tests write an older time into the record and wait for nothing (inventory §1.3).

## Acceptance

- AC-1: `node --test test/runtime/wrapper.test.ts test/runtime/start-queue.test.ts test/job/criteria-runs.test.ts
  test/hook/wake.test.ts test/config.test.ts` → exit 0.
- AC-2: `git grep -n -F 'LIMEN_CRITERIA_MINUTE_MS' -- test ':!test/config.test.ts'` → exit 1 (no match; the registry's
  inventory test names every `removed` name, R-264 Decision 4).
- AC-3: `git grep -n -F 'QUEUED_TIMEOUT_MS' -- test` → exit 1 (no match).
- AC-4: `node --test test/structure.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src test` → exit 0.
- AC-7 (judgment): each rewritten test fails at the start commit with its short value removed (the implementer's
  in-tree run, D-276 (4)); a threshold, the settle and a Check's limit fire only after the test's advance passes them;
  no test of this ticket sleeps or retries (T-31).

## Migration

None: `queued.since` and `last-start` keep their format, written from the clock's now in today's form; one test knob
becomes a `removed` name.

## Risk

- A stamp from a frozen clock lags real time by the test's age in a test project; on the seat the clock is the system
  clock, so the stamps are as today.

## Rollback

`git revert $(git log --format=%H --grep='^R-265:' adrian-rebuild --)`.

## Decisions
1. (2026-12-18, R-264's review round 2 note 4, settled by `limen-rebuild-128` under D-092; Adrian's to overturn) R-264's new
   test of a Check's grace on a failing clock (`test/job/criteria-runs.test.ts`, "LIMEN_CRITERIA_MINUTE_MS: \"1000\"")
   still waits the Check's real 1 s limit; this ticket moves it onto the clock with the test at its old line 183.
