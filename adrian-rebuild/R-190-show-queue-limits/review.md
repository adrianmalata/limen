<!-- PL: Recenzja R-190 (`limen show`: linie `queue-wait` i `time-limit`, bez `herdr-wake`; progi w linii bramki
`limen seat queue`; `3h` zamiast `3h0m`; liczba bajtów wyniku z surowego bufora). Runda 1 (noc 8/9.12): PASS, AC-1–AC-7
spełnione, dwie uwagi bez blokujących; uwaga 1 (to samo liczenie czasu czekania w dwóch modułach, T-25 (2)) do
poprawki jako F1 (`ticket.md` → Decisions (6)), uwaga 2 poprawiona przez sesję główną w `docs/commands.md`. Runda 2:
PASS, dwie uwagi przyjęte (kopia w `statistics.ts` w Open points). Stan: recenzja zamknięta w rundzie 2. -->

# Review of R-190

## Round 1 (2026-12-09, night run)

- Before: the first `rebuild-implementer` stopped at `BLOCKED` before any edit (the gate line with the thresholds is
  past AC-7's 100 characters for every reading), settled by the night under D-183 as `ticket.md` → Decisions (4) and
  (5), a night default; `compare --git` → "within its limits", a new `snapshot --git`, a fresh implementer → `DONE`;
  `compare --git` → "within its limits"; the gate → exit 0 (3589/3589, tools 800/800); `fails-before.mjs` with every
  new test file → exit 0 (45 tests, 10 fail at HEAD); `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177) with `ticket.md`, the diff and `taste.md`; `compare` →
  "unchanged"; `review-verdict.mjs` → "consistent". Verdict **PASS**: AC-1–AC-7 met; two notes, none blocking; T-29
  and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: the duration of an ended wait (`leftAt - since`) is computed in `queueWaitText` (`src/job/listing.ts`) and again in `queueWaited` (`src/job/wake-text.ts`), against T-25 (2) | fix (F1, Decisions (6)): one pure function beside `waitOf` in `src/job/record.ts`, the concept's module, which both call; no line of the wake or of `limen show` changes |
| 2 | note · observed: `docs/commands.md` says every duration of `limen show` takes one form, but the `ran` line's age (`finished 2d ago`, `formatAge`) has days | fixed by the main session in `docs/commands.md` (D-053 (2)): an age keeps its own form with days |

## Round 2 (2026-12-09, night run)

- Before: a fresh `rebuild-implementer` made F1 (`ticket.md` → Decisions (6), `timeWaited` in `src/job/record.ts`)
  with its unit test seen failing on the round-1 tree (no such export); `compare --git` → "within its limits"; the
  gate → exit 0 (3590/3590, tools 800/800); `fails-before.mjs` with every new test file and F1's → exit 0 (46 tests, 11
  fail at HEAD); the main session put that run into `outcome.md` → Fails before; `review-guard.mjs snapshot` and
  `diff`.
- Reply: `rebuild-reviewer` (effort `high`) with the same three paths; `compare` → "unchanged"; `review-verdict.mjs` →
  "consistent". Verdict **PASS**: AC-1–AC-7 met; two notes, none blocking; T-29, T-30 and T-25 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `queueTime` in `src/job/statistics.ts` still computes the ended wait itself (at HEAD, not from R-190) | accepted for a later ticket (D-092): Decision (6) names the two callers R-190 made; R-138, the last ticket of `limen stats`, is done, so `outcome.md` → Open points keeps it for the ticket that next rewrites `statistics.ts` |
| 2 | note · observed: the herdr-wake test in `test/cli/show.test.ts` also calls `renderJobDirectory` in-process | accepted: Change 1 and Decision (5) ask for the shown job's view in that file, and `limen show` builds the shown job only in a terminal, which a test through a pipe does not reach; `outcome.md` → Open points |
