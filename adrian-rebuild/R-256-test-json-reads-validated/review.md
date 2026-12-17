<!-- PL: Recenzja R-256 (skan rzutowań liczy `JSON.parse` przyjęty przez zadeklarowany typ; 36 odczytów JSON w
`test/` przez walidatory). Runda 1 (17.12, przebieg 2 nocy D-279, ponowiona, bo w przebiegu 1 recenzenta przerwał
limit 5 h): PASS, dwie uwagi bez znaleziska blokującego; uwaga 1 poprawiona w `outcome.md`, uwaga 2 dopisana do jego
otwartych punktów. Stan: zamknięta w rundzie 1. -->

# Review of R-256

## Round 1 (2026-12-17, run 2 of the night of D-279's restart)

- Before: `rebuild-implementer` → `DONE` with six deviations and two open points; `compare --git` → "within its
  limits" (run 1). The main session's gate → exit 0, tests 4600/4600, tools 872/872. `fails-before.mjs` → exit 1 with
  no failing test (1054 tests, 1046 pass, 8 skipped), as a change of tests only expects (D-276 (4), R-248 Decision 3);
  the proof that the fixture test bites is the implementer's in-tree run in `outcome.md` → `## Fails before`.
- Run 1's reviewer was cut by the five-hour limit before its reply; `compare` against run 1's snapshot named only
  `plan.md` and `state-log.md`, the main session's bookkeeping of run 2, so the cut reviewer changed nothing. The round
  ran again from protocol step 5 (D-102 (4)): a new `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-5 met; two notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `outcome.md` Open point 1 leaves out the typed return of a member read at `test/plant.ts:793` (`groupMembers`) and cites `test/cli/spawn.test.ts:3026`, HEAD's line, where the tree's is `:3027` | fixed by the main session in `outcome.md` → Open point 1 (protocol step 6: a PASS round whose fix touches only `outcome.md`) |
| 2 | note · observed: `claimsType` takes `Promise<unknown>` as `unknown` on any function's return, not only an async one, so a non-async `(): Promise<unknown> => JSON.parse(x)` is not counted; no such site exists | unchanged in code: `outcome.md` → Open point 3 keeps it for R-082, which closes the cast ratchets (D-092) |

The main session also corrected two statements of `outcome.md` the reply's AC-5 evidence showed imprecise: "no
assertion changed" now says that no expectation changed while some assertions read a renamed value or await a reader
that became async; and a repeated paragraph of `## Fails before` is gone.
