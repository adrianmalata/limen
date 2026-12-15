<!-- PL: Recenzja R-086 (budżety tekstu stałego z pomiaru końcowego plus 10 %). Runda 1 (15.12, dzień): PASS,
kryteria AC-1–AC-7 spełnione, rozmiary z `outcome.md` potwierdzone niezależnym pomiarem recenzenta, trzy uwagi bez
blokujących. Uwagę 1 (forma pojedyncza „1 more failed run” w `docs/commands.md`) poprawiła sesja główna, bo dotyczy
tylko docs; uwagi 2 i 3 bez zmian, z powodem. Stan: zamknięta w rundzie 1. -->

# Review of R-086

## Round 1 (2026-12-15, by day)

- Before: `rebuild-implementer` → `BLOCKED` before its first edit (the source comment's form), settled as Decisions 4
  and 5, a new `snapshot --git`, the same agent resumed → `DONE` (four deviations, one open point in `outcome.md`);
  `compare --git` → "within its limits". `fails-before.mjs` → exit 0: 6 of 136 tests fail at HEAD. The gate → exit 0
  (4280/4280, tools 872/872). Then `review-guard.mjs snapshot` and `diff`.
- Reply: `rebuild-reviewer` (effort `high`, D-177); `compare` → "unchanged"; `review-verdict.mjs` → "consistent".
  Verdict **PASS**: AC-1–AC-7 met; the reviewer measured the group texts with its own script (212, 291, 340, 300, 579)
  and the worker's golden (9921 → 9568 bytes, 88 ≈tokens), both equal to `outcome.md`; three notes, none blocking;
  T-29 and T-30 answered.

| # | Finding (short) | Decision |
|---|---|---|
| 1 | note · proven: `docs/commands.md` → **Checks** gives the count part only as `<k> more failed runs: …`, while the code prints `1 more failed run` for one (`src/project/project-wake.ts:322`) | fixed by the main session (D-053 (2): a PASS round whose fix touches only `docs/`): the paragraph names the singular form |
| 2 | note · proven: at `72b253ec` the three header tests fail on the missing `check-wake-runs` entry (`limitValue`), not on their assertion of the cut | no change: the limit is part of the mechanism (T-10: the value is read where it is enforced), and each test's assertion checks the cut, as the reviewer confirms; `outcome.md` → Failing before names the cause |
| 3 | note · observed: the worker's template no longer tells a survey worker to write its map to `notes.md` | no change: a survey ticket's criteria require it in code, `test -s spec/features/*/<code>-*/notes.md` (`surveyCriteria`, `src/spec/acceptance.ts`), which the task's `## Criteria` lists, and the template keeps its line on `notes.md` |
| T-29 | answer: each new test fails for one reason | — |
| T-30 | answer: the new comments say why, and their identifiers resolve | — |
