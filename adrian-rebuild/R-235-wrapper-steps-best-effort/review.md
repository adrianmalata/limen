<!-- PL: Recenzja R-235 (wrapper joba podzielony na nazwane kroki, kanały boczne przez `bestEffort` z `src/side.ts`,
odmowa STEER_INBOX_FULL w apply `limen steer` jako STATE_CHANGED). Runda 1 (16.12, noc D-273, przebieg 3): PASS,
AC-1–AC-6 spełnione, cztery uwagi bez blokujących; uwaga 3 (kolejność linii TERM po wyjściu silnika) dopisana do
`outcome.md` → Deviation 3, uwagi 1, 2 i 4 bez zmian, z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-235

## Round 1 (2026-12-16, night run 3 of D-273)

- Before: `rebuild-implementer` → `DONE` with seven deviations and three open points (`outcome.md`); `compare --git` →
  "within its limits". The main session's gate → exit 0 (4355/4355, tools 872/872); `fails-before.mjs` → exit 0 (the
  three new tests of the wrapper and the steer, `test/side.test.ts` and five ratchets of `test/structure.test.ts` fail
  at `f6f5ca8b`). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-6 met; against `f6f5ca8b`'s `runInternalJob` the split keeps the order of every call with
  an effect, the only differences being Change 2's channels and the extra wait of Deviation 3; the stop reason's
  transition, the queue, the transition to running, the gate and the terminal write stay on the main path; four notes,
  none blocking; T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · observed: when the log append fails during the end's sample, the record names `scope samples` with the append's error, and the failed read's own text is lost with the line that carried it | unchanged: N4's aim holds (the job whose engine exited 0 ends `done`, with the failure in its record); the loss is recorded in `outcome.md` → Open points 2 |
| 2 | note · proven: `steered` throws a new `stateChanged(…)` with no `cause`, so the STEER_INBOX_FULL does not travel with it | unchanged: `stateChanged(what, again)` (`src/operation.ts`) takes no cause, and every STATE_CHANGED raised in apply has this form (`src/job/group-land.ts`); the message names the fact that changed (T-38 (2)), and the rerun the runner names refuses STEER_INBOX_FULL in validate, so the refusal reaches the caller there |
| 3 | note · observed: the extra wait of Deviation 3 also puts a TERM line queued after the engine's exit before the terminal line; only the log's order changes | fixed in `outcome.md` → Deviation 3 |
| 4 | note · observed: Deviations 2–5 move no main-path write onto `bestEffort`; Change 7 catches only STEER_INBOX_FULL and rethrows anything else | unchanged: a confirmation of the ticket's Risk, nothing to fix |
