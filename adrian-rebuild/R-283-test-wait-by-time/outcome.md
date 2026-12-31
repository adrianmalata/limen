<!-- PL: Wynik R-283: testy haka powiadomień czekają na zapis na dysk do granicy czasu rzeczywistego `WAIT_MS` (60 s), a nie
do 1000 obrotów pętli zdarzeń (A-130). W 60 przebiegach pod obciążeniem dysku stara granica tym razem nie zawiodła, ale jedno
z 1740 czekań potrzebowało 1046 obrotów, czyli więcej, niż ona dopuszcza. Stan: bramka zielona, recenzja zamknięta w rundzie 1. -->

# R-283 outcome

## What was done

1. `test/hook/wake.test.ts`, `turnsUntil`: it goes on yielding with `setImmediate`, with no timer, until its condition holds, and
   fails once `WAIT_MS` (60 s) of `performance.now()` has passed, with "the condition did not hold within 60 s". `mockClock`
   mocks `Date`, `setInterval` and `setTimeout` alone, so that clock stays real. Nothing else of the file changes.

## Proof

- AC-1 `node --test test/hook/wake.test.ts` → exit 0 (83 of 83)
- AC-2 `node --test test/structure.test.ts` → exit 0 (140 of 140)
- AC-3 `npx tsc --noEmit` → exit 0
- AC-4 `npx biome check --error-on-warnings test` → exit 0
- AC-5, a condition that never holds: in a copy whose first wait of "a wake that enters no run is counted unconfirmed …" has the
  condition `() => false`, the test ends after 60.1 s with `AssertionError [ERR_ASSERTION]: the condition did not hold within 60 s`
- `node adrian-rebuild/tools/check.mjs` → exit 0; `npx biome check --error-on-warnings adrian-rebuild` → exit 0
- The main session's: `node adrian-rebuild/tools/gate.mjs --out node_modules/.rebuild-review/R-283.gate` → exit 0
  (4685/4685, tools 882/882)

## Fails before

A changed test cannot show itself failing over HEAD (D-276 (4)), so the proof is the load of the ticket's `## Problem`: the tests that
use the helper, six runs at once, beside four writers that sync 1 MiB each without a pause, in copies made with `git archive HEAD`.

| Helper | Failed runs |
|---|---|
| HEAD's, 1,000 turns | 0 of 60 |
| The new one, with its turns counted | 0 of 60 |
| The new one | 0 of 60 |

- HEAD's helper did not fail in these 60 runs, so this run alone does not show the red side. The failures on record are the main
  session's, 1 of 24 under the same load, and GitHub's two runs (`ticket.md` → `## Problem`).
- The counted runs show the cause: of their 1,740 waits one held after 1,046 turns, in 280 ms, which HEAD's bound of 1,000 turns
  would have failed; the next longest took 135 turns. The load was not raised further to force a failure.
- The main session's runs under the same load, before the ticket: HEAD's bound of 1,000 turns failed 1 of 24 runs ("a wake that
  enters no run is not counted …": "the condition did not hold in 1,000 turns of the event loop"), a bound of 200,000 turns 0 of 24;
  in 60 more, counted, two waits held after 1,103 and 2,140 turns, within 0.34 s. No `fails-before.mjs` run: the new helper passes
  over HEAD's code too, as the ticket changes no code.

## Deviations from the ticket

- `## Problem` speaks of five tests that use the helper. The load's name pattern matches four, and they are all its users.
- AC-5 asks for the load failing with the old bound. It is shown by the counted wait above and by the ticket's earlier runs, not
  by a failed run of this measurement.
- The full gate was not run by the implementer (D-161 (a)).

## Unmeasured

None.

## Open points

1. The comment of the T-31 scan (`test/structure.test.ts`) names the forms in which a test may bound a wait; the helper's, a real
   clock read between turns of the loop, is none of them, and the scan does not see it. The two texts disagree, not the tests.
