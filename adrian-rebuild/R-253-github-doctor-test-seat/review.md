<!-- PL: Recenzja R-253 (doktor GitHuba na seacie z testu i jego test sukcesu). Runda 1 (17.12, sesja dzienna
limen-rebuild-126): PASS, trzy uwagi bez znaleziska blokującego (dwa testy padają przy starym kodzie najpierw na braku
seatu testowego, a nie na własnym mechanizmie; pokrętło seatu obejmuje też Node roota), wszystkie bez zmian z powodem.
Recenzent potwierdził, że żadne pokrętło nie sięga przebiegu doktora poza trybem testowym. Stan: zamknięta w rundzie 1. -->

# Review of R-253

## Round 1 (2026-12-17, `limen-rebuild-126`)

- Before: `rebuild-implementer` → `DONE` with five deviations and four open points; `compare --git` → "within its
  limits". The main session's gate → exit 1: the tools' `test-context-size.mjs` failed 5 of 872 on
  `ERR_MODULE_NOT_FOUND` of `seat/units.ts`, which `test/plant.ts` now imported (`ticket.md` → Decision 1); a fresh
  `rebuild-implementer` moved `doctorSeat` to `test/doctor-seat.ts` → `DONE`; `compare --git` → "within its
  limits"; the gate → exit 0, tests 4567/4567, tools 872/872. `fails-before.mjs` → exit 0 (4 of 198 fail at
  `ea5c902c`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177), asked to check with special care that no knob reaches the seat's
  doctor run; `compare` → "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-6 met (AC-6:
  both knobs of kind `test`, read only through `testKnob`, the doctor outside test mode as at HEAD with
  `rootOwnedUid()` 0); three notes, none blocking.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: the Change 2 test fails at HEAD on "7 prerequisites need repair" (no test seat yet), not on the owner literal 0, so `fails-before.mjs` does not show the owner mechanism alone | unchanged: at `ea5c902c` no seat a test builds exists, so no test of the owner can reach it there; the implementer's mutation (the owner check removed) is the evidence, and `outcome.md` says so |
| 2 | note · observed: the T-03 test passes at HEAD on its "outside equals unset" half and fails only on the `inside` half; its failure on a knob read without test mode rests on the implementer's two one-off mutations | unchanged: the same reason; `outcome.md` names both mutations and their failures |
| 3 | note · observed: `LIMEN_GITHUB_SEAT` also places root's Node (`ROOT_NODE`), which the ticket's list does not name; Deviation 1, within Change 1's "the fixed paths of `seatDefaults`", read only in test mode | unchanged: it confirms Deviation 1 |
