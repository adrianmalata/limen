<!-- PL: Ticket R-244 (etap 9, piąta z dziewięciu części R-083 według D-270): historia grup z pliku `s8-groups`
przechodzi do plików swoich podmiotów: `cli/group`, `cli/spawn`, `cli/old-names`, `hook/group-peer` i
`hook/fixed-text`, a żaden test nie czyta już stanu, który zostawił inny. Znika prawdziwe czekanie: 12-sekundowa pauza,
pętla bez ograniczenia i dwa `delay` w `hook/group-peer.test.ts` ustępują porządkowi zdarzeń; znak czekania na
blokadę startu daje nowe pokrętło testowe modułu blokad (Decyzja 4). Stan: napisany 15.12 przy `bc402291`, w pracy. -->

# R-244 The group story moves to the files of its commands, hook and round modules, with no fixed hold
Vision: V-1

## Problem

- T-29 (`taste.md`), Rule (1), (3), (5), (6): a test file named after its subject (`test/<area>/<module>.test.ts` or
  `test/cli/<command>.test.ts`), one mechanism per test, a one-line opening, no `test/s<N>-` files. T-31 (4): "A scan:
  no real waiting in tests."
- D-270, quoted from `plan.md`: (1) "R-241–R-245 (M) move the `s` files (…; the group story, after R-221; …)"; (2) "(a)
  T-29 (5), one opening line, binds the files the notes name and every file a part writes or moves …; (b)
  `test/cli/<name>.test.ts` names a registry command or a registry group, … so the six group files (`ticket`, `github`,
  `group`, …) … stay; (d) a test that runs a `limen` command goes to that command's file, a test that drives a hook
  through the fake engine to the hook's file, and a test that calls a module in-process to the module's mirror (T-29
  (1))"; (3) "Its technical choices §4 1–8 stand as recommended".
- `evidence/inventories/R-083.md`: §7, row R-244: "The group story moves to `cli/group`, `hook/group-peer` and the round
  modules, with no fixed hold | M | s8; `cli/group.test.ts` (+ opening line), `hook/group-peer.test.ts` (delays
  `:409,431`), `job/group-events`, `job/group-rounds`, `cli/old-names`; `src/limit-registry.ts:573`; `s8:205` 12 s
  hold, `:260` spin | N6 (group opening), N2 part | R-083, R-221". §4 item 4: "**Real waiting, defined** as (A)–(C)
  of §1.3 plus any import of `timers/promises`; bounds (D) allowed only through `within`; FIFO gates (E) allowed when
  their writer is the test and the wait is under `until`/`within` or a test signal". §4 item 6: "**s8's 12-second
  hold**: prove the launch's wait by order (the gate released only after the racing launch is seen waiting) or shorten
  the lock's bound with the existing knob `LIMEN_LOCK_WAIT_MS` (`src/lock.ts:516-518`)". §4 item 7: "**Stories**: s3,
  s4, s8 share a session or a group across tests; each moved test gets its own plant/run (N1's rule), or a story stays
  one test file at its subject with a `before` setup and no test reading another's state."
- N6 (the note of `## Tickets` the inventory maps here, R-157 OP 6): "the opening comments of … `test/cli/group.test.ts`
  (five) … run past T-29 (5)'s 'A file opens with one line on what it tests'". N2 (D-115 (3)): "T-31 (4)'s scan for
  real waiting in tests is R-083's: it defines real waiting over the whole of `test/` … and brings its count to zero";
  its part here is s8's and `hook/group-peer.test.ts`'s waiting.
- At `bc402291`:
  - `test/s8-groups.test.ts` (564 lines, 15 tests): one plant with the group module made in `before` (`:62-95`), whose
    process is the registered coordinator and which runs one coordinator Pi session with `hook/wake.ts`, held open on
    a FIFO until `:398` releases it. File-level `group`, `roster` (`:57-58`) and `compacted` are set by `:139`, `:186`
    and `:500` and read by later tests. Tests: `:139` two concurrent `group start`s, one roster, one wake; `:186` two
    racing `limen spawn worker`s of team 2 queued behind team 1's slow launch, whose Git hook holds the launch lock
    until a FIFO write, with `await delay(12_000)` at `:207` ("past the 10 seconds after which a queued launch used to
    fail", regression `b62b837`); `:227` a member's finish while the test holds the cabinet lock, then `limen group
    status` read in an unbounded spin (`:262-264`, `while (seen === 0)`); `:287` and `:303` `limen group share` and its
    4000-character refusal; `:317` `REMOVED: group publish` on a plant of its own; `:334` a second group of three
    rounds and two routes; `:374` and `:383` read that group's continuation tasks; `:398` `limen group close` refusal,
    which ends the coordinator's session; `:415` "no step of the two groups wrote the owner's questions"; `:426` a team
    job's worker allowance held open by `hook/group-peer.ts` (R-207); `:500`, `:539` and `:555` the fixed text after a
    compaction (R-220), the last two reading `compacted`.
  - The lock: a group launch waits for `<group>/launch` through `groupLock(…, "wait")` (`src/job/spawning.ts:250`),
    which is `withLock` with the lock module's bound, 60 s (`WAIT_MS`, `src/lock.ts:24`) or `LIMEN_LOCK_WAIT_MS`;
    `b62b837`'s 10-second deadline is gone from the code.
  - `test/hook/group-peer.test.ts` (681 lines): `import { setTimeout as delay } from "node:timers/promises"` (`:11`);
    `await delay(250)` (`:532`) before an abort and `await delay(300)` (`:554`) before a held lock frees; a 3-line
    opening.
  - Openings: `test/cli/group.test.ts` 10 lines, `test/hook/fixed-text.test.ts` 2, `test/cli/spawn.test.ts` and
    `test/cli/old-names.test.ts` 1.
  - Paths of the s8 file outside it: `src/limit-registry.ts:596` (the share's 4000-character bound, `test.file`),
    `test/structure.test.ts`'s `UNPLACED` (`:2363`) and `NUMBERED` (`:2481`).
  - Helpers there: `test/cli/group.test.ts` has `groupPlant` (`:875`) and `asCoordinator` (`:138`); R-242 bounded a
    FIFO write by an `r+` open (`test/hook/wake.test.ts:1577`).

## Change

1. `test/s8-groups.test.ts`'s tests move by the subject of their assertions (Decision 1): `:139`, `:227`, `:287`,
   `:303`, `:334`, `:374`, `:383`, `:398` and `:415` → `test/cli/group.test.ts`; `:186` → `test/cli/spawn.test.ts`;
   `:317` → `test/cli/old-names.test.ts`; `:426` → `test/hook/group-peer.test.ts`; `:500`, `:539` and `:555` →
   `test/hook/fixed-text.test.ts`. Each keeps its name and assertions, but `:186`'s name by Decision 3.
2. No test reads a state another test left (N1's rule, §4 item 7): each test makes its own plant and run, or a
   `describe` whose `before` makes one run that its tests only read, so every test passes when run alone (Decision 2).
   A line that only leaves the shared story ready for a later test goes.
3. No real waiting by §4 item 4 in the moved tests and in `test/hook/group-peer.test.ts`: `:207`'s 12-second hold goes
   (Decision 3); `:262-264`'s spin becomes a wait through the plant's `until` or `within`; the two `delay`s of
   `test/hook/group-peer.test.ts` give way to an order of events (the hold's first look, the lock taken), and its
   import of `node:timers/promises` goes; a FIFO the test writes is opened `r+`, as R-242 did, so a dead reader fails
   the test instead of blocking it.
4. `test/s8-groups.test.ts` goes with `git rm`; it leaves `UNPLACED` and `NUMBERED` in `test/structure.test.ts`.
   `src/limit-registry.ts`: the share bound's `test.file` names `test/cli/group.test.ts`.
5. `test/cli/group.test.ts`, `test/hook/group-peer.test.ts` and `test/hook/fixed-text.test.ts` open with one line on
   what they test (N6, D-270 (2) (a)).

## Out of scope

- The other `s<N>-` file (R-245), `waitJob` and the scan of waiting over `test/` (R-246).
- Splitting a moved test into one test per mechanism: the splits T-29 (3) asks for are R-248's, for the tests its
  notes name.

## Acceptance

- AC-1: `node --test test/cli/group.test.ts` → exit 0.
- AC-2: `node --test test/hook/group-peer.test.ts test/hook/fixed-text.test.ts` → exit 0.
- AC-3: `node --test test/cli/spawn.test.ts test/cli/old-names.test.ts test/structure.test.ts test/limit-registry.test.ts` → exit 0.
- AC-4: `git ls-files --error-unmatch test/s8-groups.test.ts` → exit 1.
- AC-5: `git grep -n -e 's8-groups' -- src/limit-registry.ts test/structure.test.ts test/cli/group.test.ts test/cli/spawn.test.ts test/cli/old-names.test.ts test/hook/group-peer.test.ts test/hook/fixed-text.test.ts` → exit 1.
- AC-6: `git grep -n -e 'timers/promises' -e 'delay(' -e 'while (seen' -- test/cli/group.test.ts test/cli/spawn.test.ts test/cli/old-names.test.ts test/hook/group-peer.test.ts test/hook/fixed-text.test.ts` → exit 1.
- AC-7: `npx tsc --noEmit` → exit 0.
- AC-8: `npx biome check --error-on-warnings test/cli/group.test.ts test/cli/spawn.test.ts test/cli/old-names.test.ts test/hook/group-peer.test.ts test/hook/fixed-text.test.ts test/structure.test.ts src/limit-registry.ts` → exit 0.
- AC-9 (judgment): every s8 test is in the file of its subject with its name and its assertions, and each passes when
  run alone (`node --test --test-name-pattern=<its name> <file>` → 1 test, 1 pass; `outcome.md` lists the fifteen
  runs); no test reads a state another test left; the moved tests and `test/hook/group-peer.test.ts` wait only
  through the plant's `until`, `within`, `release` and `waitJob`, a test signal or an `r+` FIFO; the three files of
  Change 5 open with one line.
- AC-10: `node --test test/lock.test.ts test/config.test.ts` → exit 0 (Decision 4).

## Migration

None: tests only.

## Risk

- A moved test that relied on the story's earlier state must set up its own run; the gate shows a gap.
- More group runs in the gate add their time; the 12 seconds of `:207` go.

## Rollback

`git revert $(git log --format=%H --grep='^R-244:' adrian-rebuild --)`.

## Decisions

1. 2026-12-15 (settled by `limen-rebuild-119` under D-183 and D-270 (2) (d), as R-242 and R-243 Decision 1): a test
   goes where the subject of its assertions is. The group commands' tests (`group start`, `group status`, `group share`,
   `group close`, and the rounds' continuation tasks that `group advance` writes) go to `test/cli/group.test.ts`, the
   registry group's file (D-270 (2) (b)); `:227` asserts that `limen group status` writes the finished member's event
   once, so it goes there, not to the inventory's `job/group-events`; `:374` and `:383` run through `group start` and
   `group advance`, not in-process, so not `job/group-rounds`. `:186` runs and asserts `limen spawn worker` only, so
   `test/cli/spawn.test.ts`, beside its `GROUP_WORKER_SPAWN` test. `:317` asserts the old name's refusal, which
   `src/old-names.ts` gives, so `test/cli/old-names.test.ts`, whose place R-245 settles. `:426` asserts the hold of
   `hook/group-peer.ts` on the fake engine, so `test/hook/group-peer.test.ts`. `:500`, `:539` and `:555` assert the
   fixed text a member's `fixed.md` holds, which `hook/fixed-text.ts` sends again after a compaction, so
   `test/hook/fixed-text.test.ts`, whose opening names that text.
2. 2026-12-15 (settled under D-183 and D-270 (3), §4 item 7): the tests that only read one group run (`:374` and `:383`
   of the three-round group, `:539` and `:555` of the compaction group) may share a run made by their `describe`'s
   `before`, which runs whenever one of them runs; a test that writes (a start, a share, a spawn, a stop, a close) makes
   its own run. `:415`'s claim covers a group's whole life, so its run holds a start, a share, the group's rounds and
   wake, a stop and a close, and it asserts that none wrote `.limen/questions`. A setup that more than one target file
   needs is defined once, in `test/plant.ts` (T-25, as R-243 Decision 2); one used by one file stays in it.
3. 2026-12-15 (settled under D-183, T-31 (4) and §4 item 6): the 12-second hold goes. `b62b837`'s 10-second deadline is
   gone from the code, and a launch waits through the lock module's bound, so `:186`'s name drops "past the old
   10-second lock deadline" and says that a queued launch waits for its slow sibling. The gate opens by order, not by
   time: only once each racing launch is seen waiting for the group's launch lock, by a sign Limen already gives (a
   file or a record the plant can watch with `until`). If Limen gives no sign before a launch takes that lock, the
   implementer changes no code for one and returns `BLOCKED` with the options it found and a recommendation.
4. 2026-12-15 (the implementer's `BLOCKED` on Decision 3; settled by `limen-rebuild-119` under D-183 and D-186, not
   asked, since the sources settle it): Limen gives no sign before a launch takes `<group>/launch`: a spawn's validate
   writes nothing (T-38 (1)), and a wait for a live owner (`acquire`, `src/lock.ts:289-307`) reads the lock every 25 ms
   and writes nothing; the only injection point, `pause("busy")`, is in-process. **(a)**: this ticket adds the sign. A
   test knob of `src/config.ts`, read only in test mode (T-03), names a folder; a call of the lock module that finds a
   live owner and waits writes there one file for its process, once, the cross-process form of the `busy` pause, and
   `:186` waits with `until` for both racing launches to appear there before it writes the gate. Basis: D-029 made an
   injection point in the lock module the way to a deterministic test of two processes; T-03 allows test knobs read
   only in test mode, as `LIMEN_END_GATE` is a file a test signals through (D-029); D-270 (3) adopted §4 item 6, whose
   first form is "the gate released only after the racing launch is seen waiting"; T-31 (4). Rejected: (b) the sign
   later, which leaves `:186` with an outcome that depends on load (the losing launch refuses `GROUP_ALLOWANCE` when
   it validates after the winner's apply), a test that fails without a change of its code (z. 17, D-029); (c) either
   refusal code accepted and the wait dropped from the name, which weakens an assertion the move must keep. Decision
   3's "changes no code for one" gives way to this. `## Change` gains: `src/lock.ts` (the sign, written by the wait
   for a live owner and by no other path), `src/config.ts` (the knob, kind `test`, with what it carries),
   `test/config.test.ts` (its list of knobs) and a test of the lock module that fails before the sign (a second
   process that waits for a held lock writes its file in the knob's folder, once, and a call that takes a free lock
   writes none), in the test file of the lock module; `docs/jobs.md`'s test-mode line if it lists knobs by name beyond
   "the others of `src/config.ts`". Migration stays none: a test knob changes no format on disk and no command.
