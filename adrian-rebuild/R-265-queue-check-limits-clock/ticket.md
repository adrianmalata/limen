<!-- PL: Ticket R-265 (etap 9, trzecia część podziału R-258 przez D-281): progi i settle kolejki startowej oraz limit
Checka w runnerze kryteriów przechodzą na zegar z R-258. Znaczniki czasu, z którymi kolejka porównuje teraz (`queued.since`,
`last-start`), pochodzą z tego samego zegara; knob `LIMEN_CRITERIA_MINUTE_MS` odchodzi; poll kolejki zostaje realny.
Decyzja 1 przenosi na zegar test łaski Checka dodany w R-264. Stan: `done` 18.12 (Decyzje 2 i 3 z
rundy implementacji i bramki), po R-258 i R-264. -->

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
2. (2026-12-18, the implementer's `BLOCKED` before any change, settled by `limen-rebuild-129` under D-183; Adrian's to
   overturn) A test project's clock stands still and its `start-gate.json` sets a 1 ms settle (`test/test-project.ts:1160`),
   so under Change 2 every later start in one project would wait for an advance; `settle` is read by `parseDuration`,
   which refuses 0 (`src/job/job.ts:173`). (a): `start-gate.json`'s `settle` also takes `"0s"`, which turns the settle
   off, through a validator of its own in `src/runtime/queue-reading.ts`; the test project writes `{"settle":"0s"}`; the
   seat's default (60 s) and every other duration stay as they are; a doc sentence that names the settle's values says
   so (D-278 (2)). Rejected: (b) the settle on the machine's clock, which drops Change 2 for L10 and AC-7's settle; (c) a
   clock advance before each later start in about 20 test files, or hidden in the helpers, which shifts every exact
   advance. Why: Change 2 and AC-7 stay whole, an older file reads as it did (no migration), and a settle that is off is
   no shortened limit a test waits out (R-266 Decision 1). The implementer's open points 1–6 stand as it proposed them.
3. (2026-12-18, the main session's gate after the implementer's `DONE`; protocol step 4, a fresh implementer by D-220 (4))
   `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-265.gate` exit 1, 4601 of 4602 (tools 873 of
   873): `test/cli/spawn.test.ts:1181` "a held gate starts its queued jobs by priority, then by queue time, and a dead
   wrapper or a stopped job ahead holds none" expected "…, 3 ahead" and got "…, 2 ahead" (`:1193`). The test queues
   `early` and then `late` with no clock move, so on the test project's still clock both `queued.since` are equal now
   that the stamps come from the clock (Change 2), and the count of the jobs ahead (`src/runtime/start-queue.ts:340-345`)
   and the start order by queue time meet a tie; the implementer's run of the file passed, so a tie's order is not
   fixed. This ticket's change causes it (R-253 Decision 1), so a fresh implementer fixes it: every test whose result
   depends on the queue-time order of jobs queued in one project moves the project's clock between those spawns, this
   one among them, and `outcome.md` lists each; whether equal stamps need an order of their own in code is the
   implementer's to state in `outcome.md` with its reason (D-183; before this ticket `since` came from `new Date()`,
   whose milliseconds tie as well). `fails-before.mjs` exit 0 (11 of 256 fail at HEAD and 6 are cancelled, in seven
   files; `node_modules/.rebuild-review/R-265.fails`).
