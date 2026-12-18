<!-- PL: Ticket R-266 (etap 9, czwarta część podziału R-258 przez D-281): sześć pozostałych limitów Limena, na które testy
czekają (oczekiwanie locka, zamykanie starych kart, ponowienie zamknięcia karty, oczekiwanie steera na gotowość, czekanie
`group stop` na członka, wywołanie Herdr w hooku), przechodzi na zegar z R-258, a skan w `test/structure.test.ts` trzyma
klasę „test czeka na skrócony limit” na zerze. Stan: napisany 18.12 przy `f1285a3d`, `ready (D-281)`, po R-264 i R-265;
decyzje 1 i 2 z R-265 (settle "0s" poza skanem, trzy uwagi recenzji R-265). -->

# R-266 The other limits tests wait out run on the clock, and a scan holds the class at zero
Vision: V-9

## Problem

- D-281 split R-258 by size (inventory `evidence/inventories/R-258.md` at `f3e37a0c`, §7, part P4). The row says
  "Limen's own time limits", T-31 (4) says "no real waiting in tests", and the inventory found six limits of Limen's
  own outside the note's list that tests wait out (§1.3, at `f3e37a0c`; `hook/wake.ts` lost 7 lines since, so its
  line may differ):
  - M1, the lock's wait bound: `waitBound` (`src/lock.ts:561-564`, 60 s, test knob `LIMEN_LOCK_WAIT_MS`).
  - M2, the daily close of leftover tabs: `src/integrations/herdr.ts:412-431` (60 s, test knob
    `LIMEN_LEFTOVER_TABS_MS`).
  - M3, a tab close's one retry: `herdr.ts:120-127` (1 s).
  - M4, a steer's wait for the ready mark: `src/job/steer-delivery.ts:138-147` (2 s).
  - M5, `group stop`'s wait for each member: `src/job/group-control.ts:757-762` (6 s).
  - M6, the hook's Herdr call: `hook/wake.ts` (`execFile` with `timeout: 2_000`, `killSignal: "SIGKILL"`), a timer
    inside Node, in the coordinator's Pi, whose environment carries no test knob.
- The tests (inventory §1.4 B, about 18 tests and 13 s): the ten that assert `LOCK_TIMEOUT` with
  `LIMEN_LOCK_WAIT_MS` 100, `test/cli/github.test.ts:571` (300), `test/lock.test.ts:434` (50),
  `test/integrations/herdr.test.ts:178` and `test/cli/seat-sweep.test.ts:1031` (M2, 300), `herdr.test.ts:92` (M3, 1 s),
  `test/cli/steer.test.ts:100` (M4, 2 s), `test/cli/group.test.ts:876` (M5, 6 s), `test/hook/wake.test.ts:876` (M6,
  2 s).
- T-31 (4)'s scan (`test/structure.test.ts`) counts waiting in test code, not a test that waits for Limen's own timer
  shortened by a knob or a short value: "The scan does not count them: the timer is Limen's" (R-246 Open point 1).

## Change

1. **M1–M5** run on the process's clock (R-258's `Clock`); `LIMEN_LOCK_WAIT_MS` and `LIMEN_LEFTOVER_TABS_MS` become
   `removed` names whose replacement is the clock. The polls that wait for an event outside the process (the lock's
   25 ms re-read, the steer's 20 ms) stay real.
2. **M6**: the hook's Herdr call gets an explicit timer on a clock the hook's code is given, the system clock by
   default, which sends `SIGKILL` as today; its in-process test hands a manual clock.
3. **The tests** of Problem advance the clock past each limit in place of a knob or a real wait. A test that set
   `LIMEN_LOCK_WAIT_MS` only as a guard, so that a wrong wait fails at once (for example `seat-sweep.test.ts`'s "The
   wait is cut to 200 ms"), keeps a guard that fails without a real wait, or drops it with its reason in
   `outcome.md`.
4. **The scan of the class** in `test/structure.test.ts`, an assertion of zero with a final exception list, each entry
   with its reason and a stale check (R-082's form): it counts a test that sets a knob whose `removed` entry names the
   clock, and a test that gives one of Limen's time limits a value below its default (a worker's or route's
   `timeout`, `toolStall`, `prepare`, a Check's `[timeout: …]`, a gate file's `diagnoseAfter`, `failAfter` or
   `settle`); the polls' knobs (`LIMEN_STALL_TICK_MS`, `LIMEN_START_POLL_MS`) and `LIMEN_REAP_CONFIRM_MS` are no such
   limit. Its fixture shows one site of each kind counted; it fails at the start commit.

## Out of scope

- The bounds no test waits out (Herdr's tab call and notice, the scope start and verify, the owner's exit, the probe, the
  runner start grace, the startup grace, the seat ring, the retire; inventory §1.3).
- A scan of `src/` for `child_process`'s `timeout` option (inventory §8 10): optional; the implementer lists the sites
  in `outcome.md` → Open points.

## Acceptance

- AC-1: `node --test test/lock.test.ts test/integrations/herdr.test.ts test/cli/seat-sweep.test.ts test/cli/steer.test.ts
  test/cli/group.test.ts test/hook/wake.test.ts test/cli/github.test.ts test/config.test.ts` → exit 0.
- AC-2: `git grep -n -E 'LIMEN_(LOCK_WAIT|LEFTOVER_TABS)_MS' -- test ':!test/config.test.ts'` → exit 1 (no match; the
  registry's inventory test names every `removed` name, R-264 Decision 4).
- AC-3: `git grep -n -F 'timeout: 2_000' -- hook` → exit 1 (no match).
- AC-4: `node --test test/structure.test.ts` → exit 0.
- AC-5: `npx tsc --noEmit` → exit 0.
- AC-6: `npx biome check --error-on-warnings src hook test` → exit 0.
- AC-7 (judgment): each rewritten test fails at the start commit with its knob or wait removed (the implementer's
  in-tree run, D-276 (4)); the scan counts each kind in its fixture and holds zero on the tree; no test of this ticket
  sleeps or retries (T-31).

## Migration

None: no on-disk format, command or hook interface changes; two test knobs become `removed` names.

## Risk

- A command that wrongly waits for a lock now waits until the test's own timeout in a test project instead of failing
  after 100 ms; the guard of Change 3 covers the tests that relied on that.
- The hook runs in the coordinator's Pi: its default clock is the system clock, so the seat's 2 s bound is unchanged.

## Rollback

`git revert $(git log --format=%H --grep='^R-266:' adrian-rebuild --)`.

## Decisions
1. (2026-12-18, from R-265 Decision 2, settled by `limen-rebuild-129` under D-183; Adrian's to overturn) The scan of
   Change 4 counts a gate file's `settle` above 0 and below its default; `"0s"`, which a test project writes since R-265,
   turns the settle off, so no test waits it out, and the scan does not count it.
2. (2026-12-18, R-265's review round 1 notes 1–3, carried by `limen-rebuild-129` as R-258's notes went to R-264; Adrian's
   to overturn) (a) The two `[timeout: 1m]` tests of `test/job/criteria-runs.test.ts` ("a Check that outlives its time
   limit …" and R-265 Decision 1's grace test) pass at R-265's start commit under the gate's 180 s timeout: each also
   asserts that the run took less than the minute it moves the clock past (`result.ms < MINUTE_MS`), so a limit back on
   real time fails it. (b) `test/structure.test.ts`'s `READ_WAITS` lists all of `src/clock.ts` for `limen seat
   queue`'s read of `now`: the exception names only what a read command may reach (the clock's `now`), so a read
   command that reaches `sleep`, `after` or `heldWithin` is still a finding. (c) `queueReport`
   (`src/runtime/queue-report.ts`) reads `clock.now()` after its `readLoad()` sample, as the code before R-265 read
   `Date.now()`, so `limen seat queue`'s settle and waits are as before.
