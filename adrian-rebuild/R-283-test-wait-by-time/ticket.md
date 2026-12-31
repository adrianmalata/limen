<!-- PL: Ticket R-283 (etap 11, a1.1.2, znalezisko A-130, D-317): testy haka powiadomień czekają na prawdziwy zapis na dysk,
a granicą czekania jest 1000 obrotów pętli zdarzeń, więc na zajętym dysku test pada, choć nic nie zginęło. Po zmianie
granicą jest czas rzeczywisty. Zmienia się tylko test. Stan: napisany 31.12 przez `limen-rebuild-141`, gotowy. -->

# R-283 The wake tests bound a wait for the disk by time, not by turns of the loop
Vision: V-9

## Problem

- A-130 (medium, `audit.md`; Decision: "fix — R-283 (D-317)"): `turnsUntil` (`test/hook/wake.test.ts`) yields to the event loop
  until its condition holds and fails after 1,000 turns. The conditions wait for the hook's real asynchronous disk work, such
  as the read of the coordinator's registration and the claim's synced files, whose time has no relation to a number of turns.
- GitHub's run `52958715502` for R-282's commit `db195b8a` ended `failure` with one test, "A-129: a wake in flight gets a new
  heartbeat …", at the helper's first wait, for the claim's `accepted` file, after 71 ms. Run `52023571922` of 2026-12-26 failed in the
  same way at the same wait of "a wake that enters no run is not counted while a run settled less than 30 s ago …"; D-313 (4)
  had left its cause unread.
- Reproduced on the laptop, the five tests that use the helper, six runs at once beside four writers that sync 1 MiB each
  without a pause: 1 of 24 runs fails with the bound of 1,000 turns, 0 of 24 with 200,000. With the turns counted over 60 more
  runs, the condition held after 1,103 and 2,140 turns in two waits, each within 0.34 s, so the work was late, not lost.
- D-317 (settled by the session under D-183 and D-186): fixed before a1.1.2's close, since `main` moves only after a green run.

## Change

1. `test/hook/wake.test.ts`: `turnsUntil` goes on yielding with no timer until its condition holds, and fails once the file's
   bound of real time, `WAIT_MS`, has passed, read from a clock that `mockClock` does not mock; its message names that bound.
   What the tests assert, the mocked clock and the order of their steps stay as they are.

## Out of scope

- The product's code, the other waits of the suite, and the tests' assertions.

## Acceptance

- AC-1: `node --test test/hook/wake.test.ts` → exit 0.
- AC-2: `node --test test/structure.test.ts` → exit 0.
- AC-3: `npx tsc --noEmit` → exit 0.
- AC-4: `npx biome check --error-on-warnings test` → exit 0.
- AC-5 (judgment): no wait of the file is bounded by a number of turns any more; a condition that never holds still ends the test
  with a message within `WAIT_MS`; nothing else of the tests changes; `outcome.md` shows the load of `## Problem` failing with the
  old bound and passing with the new one.

## Migration

None: a test.

## Risk

- A condition that never holds now takes up to `WAIT_MS` to fail, where it took under 0.1 s; the loop is busy meanwhile.

## Rollback

`git revert $(git log --format=%H --grep='^R-283:' limen-a1.1.0 --)`.

## Decisions

1. (2026-12-31, `limen-rebuild-141`) Four tests use the helper, not five as `## Problem` says. AC-5's failing side is the main
   session's loaded runs, 1 of 24 with the old bound, GitHub's two runs and the counted waits over 1,000 turns: the failure is
   rare, and no run is repeated until it shows (z. 17).
